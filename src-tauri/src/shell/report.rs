//! What a report of a problem needs to say about this PC: three versions, and nothing else.

use serde::Serialize;
use tauri::{AppHandle, State};
use windows_registry::LOCAL_MACHINE;

use super::places::ProgramPlaces;
use crate::engine::updates;
use crate::settings::Settings;

const WINDOWS: &str = r"SOFTWARE\Microsoft\Windows NT\CurrentVersion";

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
        windows: windows_build(),
    })
}

/// Such as 26100.4202, as `winver` shows it.
fn windows_build() -> Option<String> {
    let facts = LOCAL_MACHINE.open(WINDOWS).ok()?;
    let build = facts.get_string("CurrentBuildNumber").ok()?;
    let revision = facts.get_u32("UBR").ok();
    Some(revision.map_or_else(|| build.clone(), |revision| format!("{build}.{revision}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_says_which_build_it_is() {
        let build = windows_build().unwrap();
        assert!(build.chars().all(|letter| letter.is_ascii_digit() || letter == '.'), "{build}");
    }
}
