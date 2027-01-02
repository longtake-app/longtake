//! What the system tells the whole program. Windows has nothing to say here.

use tauri::{AppHandle, RunEvent};

pub fn hear(_app: &AppHandle, _event: RunEvent) {}
