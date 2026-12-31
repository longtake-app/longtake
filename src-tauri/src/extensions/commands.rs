//! What the page asks about extensions.

use std::path::{Path, PathBuf};

use serde_json::{Map, Value};
use tauri::State;

use super::manifest::Manifest;
use super::registry::{self, Extension};
use super::sources::catalogue::Catalogue;
use super::sources::origin::Origin;
use super::{installer, store};
use crate::settings::Settings;
use crate::shell::places::ProgramPlaces;

#[tauri::command]
pub fn extensions_list(
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
) -> Vec<Extension> {
    registry::list(&places.extensions(&settings), &settings)
}

#[tauri::command]
pub fn extension_set_enabled(
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
    identifier: String,
    is_enabled: bool,
) -> Result<Vec<Extension>, String> {
    let all = registry::list(&places.extensions(&settings), &settings);
    let extension = all.iter().find(|each| each.manifest.identifier == identifier);
    if is_enabled && extension.is_some_and(|each| is_withdrawn(each, &places)) {
        return Err(format!("\"{identifier}\" was withdrawn because it is harmful"));
    }
    registry::set_enabled(&settings, &identifier, is_enabled)?;
    Ok(registry::list(&places.extensions(&settings), &settings))
}

fn is_withdrawn(extension: &Extension, places: &ProgramPlaces) -> bool {
    match &extension.origin {
        Some(Origin::Catalogue { identifier }) => {
            Catalogue::current(&places.data).has_withdrawn(identifier)
        }
        _ => false,
    }
}

#[tauri::command]
pub fn extension_set_updates_itself(
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
    identifier: String,
    updates_itself: bool,
) -> Result<Vec<Extension>, String> {
    registry::set_updates_itself(&settings, &identifier, updates_itself)?;
    Ok(registry::list(&places.extensions(&settings), &settings))
}

#[tauri::command]
pub fn extension_inspect(
    places: State<'_, ProgramPlaces>,
    source: PathBuf,
) -> Result<Manifest, String> {
    std::fs::create_dir_all(&places.data).map_err(|problem| problem.to_string())?;
    installer::inspect(&source, &places.data)
}

#[tauri::command]
pub fn extension_install(
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
    source: PathBuf,
) -> Result<Vec<Extension>, String> {
    let places = places.extensions(&settings);
    let manifest = installer::inspect(&source, &places.installed)?;
    if registry::is_shipped(&places, &manifest.identifier) {
        return Err(format!("\"{}\" is one that comes with the program", manifest.identifier));
    }
    installer::install(&source, &places.installed)?;
    Ok(registry::list(&places, &settings))
}

#[tauri::command]
pub fn extension_remove(
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
    identifier: String,
) -> Result<Vec<Extension>, String> {
    let places = places.extensions(&settings);
    installer::remove(&identifier, &places.installed)?;
    registry::set_enabled(&settings, &identifier, false)?;
    Ok(registry::list(&places, &settings))
}

#[tauri::command]
pub fn extension_show_folder(
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
    identifier: String,
) -> Result<(), String> {
    let extensions = registry::list(&places.extensions(&settings), &settings);
    let extension = extensions.iter().find(|each| each.manifest.identifier == identifier);
    let folder = extension.ok_or(format!("\"{identifier}\" is not there"))?.folder.clone();
    show_in_explorer(&folder)
}

#[tauri::command]
pub fn extension_storage_read(
    places: State<'_, ProgramPlaces>,
    identifier: String,
) -> Result<Map<String, Value>, String> {
    store::read(&places.extension_storage(), &identifier)
}

#[tauri::command]
pub fn extension_storage_write(
    places: State<'_, ProgramPlaces>,
    identifier: String,
    content: Map<String, Value>,
) -> Result<(), String> {
    store::write(&places.extension_storage(), &identifier, &content)
}

fn show_in_explorer(path: &Path) -> Result<(), String> {
    let mut explorer = std::process::Command::new("explorer.exe");
    if path.is_file() {
        explorer.arg("/select,");
    }
    explorer.arg(path).spawn().map(drop).map_err(|problem| problem.to_string())
}
