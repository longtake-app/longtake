//! The running mpv: inside of this program where its library is, so that its picture is in our
//! window, and else a program of its own with a window of its own.

use std::path::Path;
use std::process::Stdio;

use tauri::AppHandle;
use tokio::process::{Child, Command};

use super::inside::library::Library;
use super::inside::Inside;
use super::together;

pub enum Engine {
    Inside(Inside),
    Program(Child),
}

impl Engine {
    pub fn id(&self) -> Option<u32> {
        match self {
            Self::Inside(inside) => Some(inside.identifier()),
            Self::Program(child) => child.id(),
        }
    }

    pub async fn wait(&mut self) -> std::io::Result<()> {
        match self {
            Self::Inside(inside) => inside.wait().await,
            Self::Program(child) => drop(child.wait().await?),
        }
        Ok(())
    }

    /// Nothing can end a library from outside: it is asked once more.
    pub async fn kill(&mut self) -> std::io::Result<()> {
        match self {
            Self::Inside(inside) => inside.quit(),
            Self::Program(child) => child.kill().await?,
        }
        Ok(())
    }
}

pub async fn start(
    app: &AppHandle,
    program: &Path,
    window: isize,
    arguments: &[String],
) -> Result<Engine, String> {
    if let Some(library) = Library::beside(program) {
        match Inside::start(app, library, window, arguments).await {
            Ok(inside) => return Ok(Engine::Inside(inside)),
            Err(problem) => eprintln!("mpv gets a window of its own: {problem}"),
        }
    }
    let mut command = Command::new(program);
    command.args(together::arguments()).args(arguments);
    command.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    together::spawn(&mut command).map(Engine::Program).map_err(|problem| problem.to_string())
}
