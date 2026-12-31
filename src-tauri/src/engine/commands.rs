//! What the page asks of the engine.

use serde_json::Value;
use tauri::{AppHandle, State};

use super::configuration::shipped;
use super::controller::Controller;
use super::gate;

#[tauri::command]
pub async fn engine_command(
    app: AppHandle,
    controller: State<'_, Controller>,
    command: Vec<Value>,
) -> Result<Value, String> {
    gate::check(&command, shipped())?;
    controller.ask(&app, &command).await
}
