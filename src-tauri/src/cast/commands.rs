//! What the page asks about televisions.

use serde::Deserialize;
use tauri::{AppHandle, Manager, State};

use super::caster::{supply_of, Cast, Caster};
use super::conversation::Order;
use super::discovery::{self, Television};
use super::encoder::Choices;
use crate::engine::controller::Controller;
use crate::settings::Settings;
use crate::shell::places::ProgramPlaces;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Wish {
    title: String,
    duration: f64,
    position: f64,
    /// Given when the television can play the file itself.
    original_kind: Option<String>,
    choices: Choices,
}

/// Those that were found last. The page names one of them, and never an address of its own.
#[derive(Default)]
pub struct Televisions(std::sync::Mutex<Vec<Television>>);

#[tauri::command]
pub async fn cast_find(app: AppHandle) -> Result<Vec<Television>, String> {
    let found = tauri::async_runtime::spawn_blocking(discovery::find).await;
    let found = found.map_err(|problem| problem.to_string())??;
    *app.state::<Televisions>().0.lock().unwrap() = found.clone();
    Ok(found)
}

#[tauri::command]
pub async fn cast_begin(app: AppHandle, television: String, wish: Wish) -> Result<(), String> {
    let known = app.state::<Televisions>().0.lock().unwrap().clone();
    let television = known.into_iter().find(|each| each.identifier == television);
    let television = television.ok_or("this television was not found")?;
    let film = app.state::<Controller>().film().ok_or("no film is open")?;
    let settings = app.state::<Settings>();
    let engine = app.state::<ProgramPlaces>().engine(&settings).ok_or("there is no mpv")?;
    let Wish { title, duration, position, original_kind, choices } = wish;
    // Which way of converting works is tried out, and that takes a moment.
    let supply =
        tauri::async_runtime::spawn_blocking(move || supply_of(&engine, original_kind, choices));
    let supply = supply.await.map_err(|problem| problem.to_string())??;
    let cast = Cast { television, film, title, duration, position, supply };
    app.state::<Caster>().begin(&app, cast);
    Ok(())
}

#[tauri::command]
pub fn cast_play(caster: State<'_, Caster>) {
    caster.order(Order::Play);
}

#[tauri::command]
pub fn cast_pause(caster: State<'_, Caster>) {
    caster.order(Order::Pause);
}

#[tauri::command]
pub fn cast_seek(caster: State<'_, Caster>, seconds: f64) {
    caster.order(Order::Seek(seconds));
}

#[tauri::command]
pub fn cast_stop(caster: State<'_, Caster>) {
    caster.order(Order::Stop);
}
