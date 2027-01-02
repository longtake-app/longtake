//! One mpv without a window that jumps to a moment and writes the picture down.

use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Arc;
use std::time::Instant;

use serde_json::{json, Value};
use tokio::process::{Child, Command};
use tokio::sync::{mpsc, Mutex};

use crate::configuration::{shipped, PreviewConfiguration};
use crate::engine::configuration::shipped as shipped_engine;
use crate::engine::connection::Connection;
use crate::engine::{launch, together};
use crate::shell::console::WithoutConsole;

const PICTURE_FILE: &str = "preview.jpg";

#[derive(Clone, Debug, PartialEq)]
pub struct Moment {
    pub film: String,
    pub step: u64,
}

struct Maker {
    connection: Connection,
    events: mpsc::UnboundedReceiver<Value>,
    film: String,
    used_at: Instant,
    _process: Child,
}

#[derive(Default)]
struct Inside {
    maker: Option<Maker>,
    /// The newest last. Going back over the bar shows what was made a moment ago.
    kept: VecDeque<(Moment, Vec<u8>)>,
}

pub struct Previews {
    folder: PathBuf,
    inside: Arc<Mutex<Inside>>,
}

impl Previews {
    pub fn new(folder: PathBuf) -> Self {
        // One that was left behind when the program could not end by itself.
        let _ = std::fs::remove_file(folder.join(PICTURE_FILE));
        Self { folder, inside: Arc::default() }
    }

    pub async fn picture(&self, program: &Path, moment: Moment) -> Result<Vec<u8>, String> {
        let configuration = &shipped().preview;
        let mut inside = self.inside.lock().await;
        if let Some((_, picture)) = inside.kept.iter().find(|(held, _)| *held == moment) {
            return Ok(picture.clone());
        }
        let mut maker = match inside.maker.take() {
            Some(maker) => maker,
            None => {
                self.end_after_rest();
                start(program, configuration).await?
            }
        };
        let file = self.folder.join(PICTURE_FILE);
        let making = maker.make(&moment, &file, configuration);
        // One that was not made in time is let go with its engine: it may be stuck.
        let made = tokio::time::timeout(configuration.wait(), making).await;
        // What was watched stays on no disk.
        let _ = tokio::fs::remove_file(&file).await;
        let picture = made.map_err(|_| "the picture took too long".to_string())??;
        maker.used_at = Instant::now();
        inside.maker = Some(maker);
        inside.kept.push_back((moment, picture.clone()));
        while inside.kept.len() > configuration.kept_pictures {
            inside.kept.pop_front();
        }
        Ok(picture)
    }

    /// Lets go of the film too, so that it can be moved or deleted.
    pub async fn rest(&self) {
        self.inside.lock().await.maker = None;
    }

    fn end_after_rest(&self) {
        let inside = self.inside.clone();
        let rest = shipped().preview.rest();
        tauri::async_runtime::spawn(async move {
            loop {
                tokio::time::sleep(rest).await;
                let mut inside = inside.lock().await;
                let is_used = |maker: &Maker| maker.used_at.elapsed() < rest;
                if !inside.maker.as_ref().is_some_and(is_used) {
                    inside.maker = None;
                    break;
                }
            }
        });
    }
}

async fn start(program: &Path, configuration: &PreviewConfiguration) -> Result<Maker, String> {
    let pipe_name = launch::next_pipe_name(shipped_engine());
    let mut command = Command::new(program);
    command
        .args(&configuration.arguments)
        .arg(format!("--vf=lavfi=[scale={}:-2]", configuration.width))
        .arg(format!("--screenshot-jpeg-quality={}", configuration.quality))
        .arg(format!("--input-ipc-server={pipe_name}"))
        .args(together::arguments())
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .without_console();
    let process = together::spawn(&mut command).map_err(|problem| problem.to_string())?;
    let (connection, events) = Connection::open(&pipe_name, shipped_engine()).await?;
    let (film, used_at) = (String::new(), Instant::now());
    Ok(Maker { connection, events, film, used_at, _process: process })
}

impl Maker {
    async fn make(
        &mut self,
        moment: &Moment,
        file: &Path,
        configuration: &PreviewConfiguration,
    ) -> Result<Vec<u8>, String> {
        if self.film != moment.film {
            self.film.clear();
            self.connection.ask(&[json!("loadfile"), json!(moment.film)]).await?;
            self.until_shown().await?;
            self.film.clone_from(&moment.film);
        }
        let seconds = moment.step as f64 * configuration.step_seconds;
        self.connection.ask(&[json!("seek"), json!(seconds), json!("absolute+keyframes")]).await?;
        self.until_shown().await?;
        let place = file.to_string_lossy();
        self.connection.ask(&[json!("screenshot-to-file"), json!(place), json!("video")]).await?;
        tokio::fs::read(file).await.map_err(|problem| problem.to_string())
    }

    async fn until_shown(&mut self) -> Result<(), String> {
        while let Some(message) = self.events.recv().await {
            match message.get("event").and_then(Value::as_str) {
                Some("playback-restart") => return Ok(()),
                // The end of the film before this one is told too, with the reason "stop".
                Some("end-file") if message["reason"] == json!("error") => break,
                _ => (),
            }
        }
        Err("the film cannot be opened".to_string())
    }
}
