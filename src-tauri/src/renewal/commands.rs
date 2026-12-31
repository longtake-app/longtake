//! What the page asks about new versions of this program.

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use super::release::Release;
use super::{is_possible, shipped, Renewal};
use crate::extensions::sources::web;
use crate::settings::Settings;
use crate::shell::places::ProgramPlaces;
use crate::shell::window;

const CHANNEL: &str = "updateChannel";
const BETA: &str = "beta";
const PROGRESS: &str = "program-update-progress";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgramUpdate {
    installed: String,
    newest: String,
    is_newer: bool,
}

async fn fetch(address: String) -> Result<Vec<u8>, web::Problem> {
    let work = tauri::async_runtime::spawn_blocking(move || web::fetch(&address));
    work.await.map_err(|problem| web::Problem::Other(problem.to_string()))?
}

async fn newest(channel: &str) -> Result<Release, String> {
    if !is_possible() {
        return Err("this copy was not installed, so it cannot be renewed".to_string());
    }
    let address = shipped().channels.get(channel).ok_or("there is no such channel")?;
    Release::read(&fetch(address.clone()).await?)
}

#[tauri::command]
pub async fn program_update_look(
    app: AppHandle,
    settings: State<'_, Settings>,
) -> Result<ProgramUpdate, String> {
    let channel = settings.text(CHANNEL).unwrap_or_default();
    let release = newest(&channel).await?;
    let installed = &app.package_info().version;
    Ok(ProgramUpdate {
        installed: installed.to_string(),
        newest: release.version.to_string(),
        is_newer: release.is_wanted(installed, channel == BETA),
    })
}

/// Fetches the new version and proves it. It is put in when the window is closed.
#[tauri::command]
pub async fn program_update_fetch(
    app: AppHandle,
    settings: State<'_, Settings>,
    places: State<'_, ProgramPlaces>,
    renewal: State<'_, Renewal>,
) -> Result<(), String> {
    let channel = settings.text(CHANNEL).unwrap_or_default();
    let release = newest(&channel).await?;
    if !release.is_wanted(&app.package_info().version, channel == BETA) {
        return Err("there is nothing newer".to_string());
    }
    let (address, teller) = (release.address.clone(), app.clone());
    let work = move || web::fetch_telling(&address, |share| drop(teller.emit(PROGRESS, share)));
    let installer = tauri::async_runtime::spawn_blocking(work).await;
    let installer = installer.map_err(|problem| problem.to_string())??;
    let public_key = shipped().public_key.as_deref().ok_or("nothing can be proven")?;
    release.prove(&installer, public_key)?;
    renewal.keep(&places.new_versions(), &installer)
}

/// Closes the window now and opens it again in the new version.
#[tauri::command]
pub fn program_update_restart(app: AppHandle) {
    window::leave(app, true);
}
