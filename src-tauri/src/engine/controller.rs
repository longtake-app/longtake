//! Keeps one engine running while a film is open: starts it, talks to it and lets it go.

use std::path::PathBuf;
use std::sync::{Arc, Mutex as PlainMutex};

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use tokio::sync::Mutex;

use super::configuration::{shipped, EngineConfiguration};
use super::connection::Connection;
use super::launch::{self, Launch};
use super::opening::Opening;
use super::process::{self, Engine};
use super::{listening, surface};
use crate::history::keeper::History;

const NO_MEMORY: [&str; 3] = ["set", "save-position-on-quit", "no"];
/// After these another film plays, so what is to be remembered of this one is written first.
const LEAVING: [&str; 5] =
    ["loadfile", "playlist-next", "playlist-play-index", "playlist-prev", "stop"];

/// What an engine is started with, beside the files.
#[derive(Clone)]
pub struct Setup {
    pub program: PathBuf,
    pub window: isize,
    pub scripts: Vec<String>,
    pub options: Vec<String>,
    /// Used instead of a name of our own, so that others who look there find this engine.
    pub personal_pipe: Option<String>,
    /// Whether a film goes on where it was left.
    pub remembers: bool,
}

struct Running {
    connection: Arc<Connection>,
    process: Engine,
    remembers: bool,
}

#[derive(Default)]
pub struct Controller {
    running: Mutex<Option<Running>>,
    program: PlainMutex<Option<PathBuf>>,
    film: PlainMutex<Option<String>>,
}

impl Controller {
    pub async fn start(
        &self,
        app: &AppHandle,
        setup: Setup,
        opening: &Opening,
    ) -> Result<(), String> {
        let configuration = shipped();
        let mut running = self.running.lock().await;
        if let Some(earlier) = running.take() {
            end(app, earlier, configuration).await;
        }
        let launch = Launch {
            program: &setup.program,
            window: setup.window,
            scripts: &setup.scripts,
            options: &setup.options,
            opening,
        };
        let own_pipe = || launch::next_pipe_name(configuration);
        let pipe_name = setup.personal_pipe.clone().unwrap_or_else(own_pipe);
        let arguments = launch::arguments(&launch, &pipe_name, configuration);
        let process = process::start(app, launch.program, launch.window, &arguments)
            .await
            .map_err(|problem| format!("mpv could not be started: {problem}"))?;
        let identifier = process.id().unwrap_or_default();
        let (connection, incoming) = Connection::open(&pipe_name, configuration).await?;
        connection.observe(&configuration.observed_properties)?;
        *self.program.lock().unwrap() = Some(setup.program.clone());
        tauri::async_runtime::spawn(listening::pass_on(app.clone(), incoming, identifier));
        tauri::async_runtime::spawn(async move {
            if !surface::settle(setup.window, identifier, configuration).await {
                eprintln!("the engine made no window to put below the page");
            }
        });
        let (connection, remembers) = (Arc::new(connection), setup.remembers);
        *running = Some(Running { connection, process, remembers });
        Ok(())
    }

    pub async fn ask(&self, app: &AppHandle, command: &[Value]) -> Result<Value, String> {
        let running = self.running.lock().await;
        let current = running.as_ref().ok_or("the engine is not running")?;
        let (connection, remembers) = (current.connection.clone(), current.remembers);
        drop(running);
        let name = command.first().and_then(Value::as_str).unwrap_or_default();
        if remembers && LEAVING.contains(&name) {
            let _ = connection.ask(&[json!(remembering(app))]).await;
        }
        connection.ask(command).await
    }

    pub async fn stop(&self, app: &AppHandle) {
        if let Some(running) = self.running.lock().await.take() {
            end(app, running, shipped()).await;
        }
        self.learn_film(None);
    }

    pub async fn is_running(&self) -> bool {
        self.running.lock().await.is_some()
    }

    /// True for the engine that runs now, and false for one that was let go.
    pub async fn is_current(&self, identifier: u32) -> bool {
        let running = self.running.lock().await;
        running.as_ref().and_then(|running| running.process.id()) == Some(identifier)
    }

    pub fn learn_film(&self, film: Option<&str>) {
        *self.film.lock().unwrap() = film.map(str::to_string);
    }

    pub fn film(&self) -> Option<String> {
        self.film.lock().unwrap().clone()
    }

    pub fn program(&self) -> Option<PathBuf> {
        self.program.lock().unwrap().clone()
    }
}

/// A film seen to its end begins anew the next time, and so does one that leaves no trace.
fn remembering(app: &AppHandle) -> &'static str {
    let history = app.state::<History>();
    match history.is_watched() || history.is_unrecorded() {
        true => "delete-watch-later-config",
        false => "write-watch-later-config",
    }
}

/// mpv is asked to go; only one that does not is ended.
async fn end(app: &AppHandle, mut running: Running, configuration: &EngineConfiguration) {
    app.state::<History>().save();
    let is_unrecorded = app.state::<History>().is_unrecorded();
    if is_unrecorded {
        // Somebody may have told mpv itself to remember.
        let _ = running.connection.ask(&NO_MEMORY.map(|word| json!(word))).await;
    }
    if running.remembers || is_unrecorded {
        let _ = running.connection.ask(&[json!(remembering(app))]).await;
    }
    let connection = running.connection.clone();
    tauri::async_runtime::spawn(async move {
        let _ = connection.ask(&[json!("quit")]).await;
    });
    let waited = tokio::time::timeout(configuration.quit_timeout(), running.process.wait());
    if waited.await.is_err() {
        let _ = running.process.kill().await;
    }
}
