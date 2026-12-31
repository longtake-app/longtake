//! What the page asks of the engine.

use serde_json::Value;
use tauri::{AppHandle, State};

use super::configuration::shipped;
use super::controller::Controller;
use super::gate;
use super::updates::{self, EngineUpdate};
use crate::preview::maker::Previews;
use crate::settings::Settings;
use crate::shell::places::ProgramPlaces;

#[tauri::command]
pub async fn engine_command(
    app: AppHandle,
    controller: State<'_, Controller>,
    command: Vec<Value>,
) -> Result<Value, String> {
    gate::check(&command, shipped())?;
    controller.ask(&app, &command).await
}

#[tauri::command]
pub async fn engine_update_look(
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
) -> Result<EngineUpdate, String> {
    let engine = places.engine(&settings).ok_or("there is no mpv")?;
    updates::look(&engine).await
}

/// Puts mpv on a PC that has none. What counts afterwards is that it is found, not what was said.
#[tauri::command]
pub async fn engine_add(
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
) -> Result<(), String> {
    updates::add().await?;
    places.engine(&settings).map(drop).ok_or("mpv is not in any of the usual places".to_string())
}

/// A program that runs cannot be replaced, so nobody may be watching.
#[tauri::command]
pub async fn engine_update_install(
    controller: State<'_, Controller>,
    previews: State<'_, Previews>,
) -> Result<(), String> {
    if controller.is_running().await {
        return Err("a film is open".to_string());
    }
    previews.rest().await;
    updates::install().await
}
