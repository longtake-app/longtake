//! Offers this program as one that opens films. On a Mac the person chooses in the Finder, and the
//! bundle says what it can open: see docs/MAC.md.

use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileKindOwner {
    ending: String,
    is_ours: bool,
}

#[tauri::command]
pub fn default_player_read() -> Vec<FileKindOwner> {
    Vec::new()
}

#[tauri::command]
pub fn default_player_offer() -> Result<(), String> {
    Err("this is not there on a Mac yet".to_string())
}
