//! The media keys and the panel "Now Playing". Nobody tells macOS yet what is playing: see
//! docs/MAC.md.

use tauri::AppHandle;

#[derive(Default)]
pub struct MediaControls {}

pub fn name_program(_app: &AppHandle) {}

pub fn attach(_app: &AppHandle, _window: isize) {}

#[tauri::command]
pub fn media_controls_show() -> Result<(), String> {
    Ok(())
}

pub fn show_picture(_app: &AppHandle, _picture: &[u8]) {}
