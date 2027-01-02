//! The running mpv: on Windows a program of its own, which draws into our window.

use std::path::Path;
use std::process::Stdio;

use tauri::AppHandle;
use tokio::process::{Child, Command};

use super::together;
use crate::shell::console::WithoutConsole;

pub type Engine = Child;

pub async fn start(
    _app: &AppHandle,
    program: &Path,
    _window: isize,
    arguments: &[String],
) -> Result<Engine, String> {
    let mut command = Command::new(program);
    command
        .args(arguments)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .without_console();
    together::spawn(&mut command).map_err(|problem| problem.to_string())
}
