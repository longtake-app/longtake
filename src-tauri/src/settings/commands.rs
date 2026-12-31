use serde_json::{Map, Value};
use tauri::State;

use super::Settings;

#[tauri::command]
pub fn settings_read(settings: State<'_, Settings>) -> Map<String, Value> {
    settings.whole()
}

#[tauri::command]
pub fn settings_change(
    settings: State<'_, Settings>,
    changes: Map<String, Value>,
) -> Result<Map<String, Value>, String> {
    settings.change(changes)
}
