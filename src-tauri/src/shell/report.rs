//! What a report of a problem needs to say about this PC: three versions, and nothing else.

use serde::Serialize;
use tauri::{AppHandle, State};

use super::places::ProgramPlaces;
use crate::engine::updates;
use crate::settings::Settings;
use crate::shell::system;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Versions {
    program: String,
    engine: Option<String>,
    windows: Option<String>,
}

#[tauri::command]
pub async fn report_versions(
    app: AppHandle,
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
) -> Result<Versions, String> {
    let engine = match places.engine(&settings) {
        Some(engine) => updates::installed(&engine).await,
        None => None,
    };
    Ok(Versions {
        program: app.package_info().version.to_string(),
        engine,
        windows: system::version(),
    })
}
