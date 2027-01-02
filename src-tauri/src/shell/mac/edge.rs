//! The window as macOS knows it. Corners and shadow are drawn by the system.

use tauri::WebviewWindow;

/// The address of the `NSWindow`.
pub fn handle(window: &WebviewWindow) -> tauri::Result<isize> {
    window.ns_window().map(|window| window as isize)
}

pub fn draw(_window: &WebviewWindow, _is_fullscreen: bool) {}
