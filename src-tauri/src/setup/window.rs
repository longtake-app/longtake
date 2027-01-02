//! The small window of the installer and the uninstaller.

use std::time::Duration;

use tauri::utils::config::Color;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

use super::commands::Working;
use super::configuration::shipped;
use crate::shell::edge;
use crate::shell::window::starts_quietly;

const LONGEST_WAIT: Duration = Duration::from_secs(4);
const PAGE: &str = "setup.html";
const NAME: &str = "setup";
const VIEW_FOLDER: &str = "view";
/// The colour the page begins with, before it is there.
const BACKDROP: Color = Color(0x10, 0x10, 0x15, u8::MAX);

pub fn build(app: &AppHandle) -> tauri::Result<()> {
    let size = &shipped().window;
    let is_quiet = starts_quietly();
    // What the web view keeps lies beside this copy of the program and goes away with it.
    let here = std::env::current_exe()?.with_file_name(VIEW_FOLDER);
    let window = WebviewWindowBuilder::new(app, NAME, WebviewUrl::App(PAGE.into()))
        .title(format!("{} Setup", app.package_info().name))
        .inner_size(size.width, size.height)
        .resizable(false)
        .maximizable(false)
        .center()
        .decorations(false)
        .shadow(true)
        .browser_accelerator_keys(false)
        .data_directory(here)
        .background_color(BACKDROP)
        .visible(false)
        .focused(!is_quiet)
        .focusable(!is_quiet)
        .always_on_bottom(is_quiet)
        .skip_taskbar(is_quiet)
        .build()?;
    edge::draw(&window, false);
    // The page says when it is drawn. A window that never came would leave Windows waiting.
    let waiting = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(LONGEST_WAIT);
        show(&waiting);
    });
    let handle = app.clone();
    window.on_window_event(move |event| {
        // Half an installation helps nobody: it is cancelled in the window, not by closing it.
        if let WindowEvent::CloseRequested { api, .. } = event {
            if handle.state::<Working>().is_working() {
                api.prevent_close();
            }
        }
    });
    Ok(())
}

pub fn show(app: &AppHandle) {
    let Some(window) = app.get_webview_window(NAME) else { return };
    if !window.is_visible().unwrap_or_default() {
        let _ = window.show();
        if !starts_quietly() {
            let _ = window.set_focus();
        }
    }
}
