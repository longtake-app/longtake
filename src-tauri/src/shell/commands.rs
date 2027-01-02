//! What the page asks of the program itself.

use std::path::PathBuf;

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, State, WebviewWindow};

use super::places::{holds_all, ProgramPlaces};
use super::{edge, playing, store_package};
use crate::configuration::{shipped, FileKinds};
use crate::engine::controller::Controller;
use crate::engine::{configuration as engine_configuration, locate};
use crate::renewal;
use crate::settings::Settings;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgramFacts {
    version: String,
    renews_itself: bool,
    is_from_store: bool,
    engine: Option<PathBuf>,
    personal_configuration: Option<PathBuf>,
    panel_shader: PathBuf,
    reads_websites: bool,
    file_kinds: FileKinds,
}

#[tauri::command]
pub fn program_facts(
    app: AppHandle,
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
) -> ProgramFacts {
    let engine = places.engine(&settings);
    ProgramFacts {
        reads_websites: locate::reads_websites(engine.as_deref(), engine_configuration::shipped()),
        version: app.package_info().version.to_string(),
        renews_itself: renewal::is_possible(),
        is_from_store: store_package::application().is_some(),
        engine,
        personal_configuration: places.personal_configuration(&settings),
        panel_shader: places.panel_shader(),
        file_kinds: shipped().files.clone(),
    }
}

/// The page hides its controls while a film plays, and the buttons of the window go with them.
#[tauri::command]
pub fn window_buttons_show(window: WebviewWindow, is_shown: bool) {
    edge::show_buttons(&window, is_shown);
}

#[tauri::command]
pub fn page_ready(app: AppHandle) {
    playing::page_is_ready(&app);
}

#[tauri::command]
pub async fn play_files(app: AppHandle, files: Vec<String>) -> Result<(), String> {
    playing::play(&app, playing::opening_of(files)).await
}

#[tauri::command]
pub async fn play_again(app: AppHandle) -> Result<(), String> {
    playing::play_again(&app).await
}

#[tauri::command]
pub async fn stop_playing(app: AppHandle, controller: State<'_, Controller>) -> Result<(), String> {
    controller.stop(&app).await;
    Ok(())
}

/// Of these lists of shader files, given with the folder they lie in below the person's mpv
/// folder, the ones that are there whole.
#[tauri::command]
pub fn personal_shaders(
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
    folder: String,
    sets: Vec<Vec<String>>,
) -> Vec<Value> {
    let Some(place) = places.personal_configuration(&settings) else { return Vec::new() };
    let place = place.join(folder);
    let whole = |files: Vec<String>| match holds_all(&place, &files) {
        true => files.iter().map(|file| Value::from(place.join(file).to_string_lossy())).collect(),
        false => Value::Null,
    };
    sets.into_iter().map(whole).collect()
}
