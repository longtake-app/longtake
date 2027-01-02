use serde_json::{Map, Value};
use tauri::State;

use super::{Settings, UNRECORDED};
use crate::history::keeper::History;

#[tauri::command]
pub fn settings_read(settings: State<'_, Settings>) -> Map<String, Value> {
    settings.whole()
}

#[tauri::command]
pub fn settings_change(
    settings: State<'_, Settings>,
    history: State<'_, History>,
    changes: Map<String, Value>,
) -> Result<Map<String, Value>, String> {
    let whole = settings.change(changes)?;
    history.leave_out(settings.texts(UNRECORDED));
    Ok(whole)
}
