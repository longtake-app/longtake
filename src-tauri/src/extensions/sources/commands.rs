//! What the page asks about places to fetch extensions from. All of it can take a while.

use std::path::PathBuf;

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use super::catalogue::Catalogue;
use super::origin::Origin;
use super::updates::{self, Updates};
use super::{github, waiting, web};
use crate::extensions::manifest::{Manifest, FILE_NAME};
use crate::extensions::registry;
use crate::settings::Settings;
use crate::shell::places::ProgramPlaces;
use crate::shell::store_package;
use crate::storage;

/// What was fetched and waits for the person's answer.
#[derive(Serialize)]
pub struct Candidate {
    source: PathBuf,
    manifest: Manifest,
    /// What else could be taken from the same project.
    choices: Vec<String>,
}

/// What is known of the store without asking it.
#[tauri::command]
pub fn catalogue_read(places: State<'_, ProgramPlaces>) -> Catalogue {
    Catalogue::current(&places.data)
}

/// The same after asking the store, which happens when the person looks through it.
#[tauri::command]
pub async fn catalogue_renew(app: AppHandle) -> Result<Catalogue, String> {
    aside(move || Catalogue::renewed(&app.state::<ProgramPlaces>().data)).await
}

#[tauri::command]
pub async fn catalogue_fetch(app: AppHandle, identifier: String) -> Result<Candidate, String> {
    aside(move || {
        let data = &app.state::<ProgramPlaces>().data;
        let folder = waiting::next(data)?;
        Catalogue::current(data).fetch(&identifier, &folder)?;
        candidate(folder, Vec::new())
    })
    .await
}

#[tauri::command]
pub async fn github_fetch(
    app: AppHandle,
    address: String,
    file: Option<String>,
) -> Result<Candidate, String> {
    if store_package::application().is_some() {
        return Err("the edition of the Microsoft Store takes reviewed extensions only".to_string());
    }
    aside(move || {
        let waiting = waiting::next(&app.state::<ProgramPlaces>().data)?;
        let (folder, choices) = github::fetch(&address, file, &waiting)?;
        candidate(folder, choices)
    })
    .await
}

/// The newer version of something that is installed, from where it came.
#[tauri::command]
pub async fn extension_fetch_update(
    app: AppHandle,
    identifier: String,
) -> Result<Candidate, String> {
    let extensions = installed(&app);
    let extension = extensions.into_iter().find(|each| each.manifest.identifier == identifier);
    let mut newer = match extension.and_then(|extension| extension.origin) {
        Some(Origin::Catalogue { identifier }) => catalogue_fetch(app, identifier).await,
        Some(Origin::GitHub { repository, file, .. }) => github_fetch(app, repository, file).await,
        None => Err("nobody knows where it came from".to_string()),
    }?;
    // It takes the place of the one it is an update of, whatever the project calls itself now.
    newer.manifest.identifier = identifier;
    let file = newer.source.join(FILE_NAME);
    storage::write(&file, &newer.manifest).map_err(|problem| problem.to_string())?;
    Ok(newer)
}

#[tauri::command]
pub async fn extension_updates(app: AppHandle) -> Result<Updates, String> {
    let extensions = installed(&app);
    aside(move || {
        let data = &app.state::<ProgramPlaces>().data;
        let catalogue = Catalogue::renewed(data).unwrap_or_else(|_| Catalogue::current(data));
        Ok(updates::find(&extensions, &catalogue, |each| each.latest()))
    })
    .await
}

/// Opens a page in the person's browser, on one of the hosts extensions come from.
#[tauri::command]
pub fn website_open(address: String) -> Result<(), String> {
    if !web::is_known(&address) {
        return Err(format!("\"{address}\" is not opened from here"));
    }
    let explorer = std::process::Command::new("explorer.exe").arg(address).spawn();
    explorer.map(drop).map_err(|problem| problem.to_string())
}

fn installed(app: &AppHandle) -> Vec<registry::Extension> {
    let settings = app.state::<Settings>();
    registry::list(&app.state::<ProgramPlaces>().extensions(&settings), &settings)
}

fn candidate(source: PathBuf, choices: Vec<String>) -> Result<Candidate, String> {
    Ok(Candidate { manifest: Manifest::read(&source)?, source, choices })
}

/// The window must not stand still while the network is asked.
async fn aside<Answer: Send + 'static>(
    work: impl FnOnce() -> Result<Answer, String> + Send + 'static,
) -> Result<Answer, String> {
    let done = tauri::async_runtime::spawn_blocking(work).await;
    done.map_err(|problem| problem.to_string())?
}
