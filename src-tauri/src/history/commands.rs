use tauri::State;

use super::entries::Entry;
use super::keeper::History;

#[tauri::command]
pub fn history_list(history: State<'_, History>) -> Vec<Entry> {
    history.list()
}

/// Without a name everything is forgotten.
#[tauri::command]
pub fn history_forget(history: State<'_, History>, identifier: Option<String>) -> Vec<Entry> {
    history.forget(identifier.as_deref());
    history.list()
}
