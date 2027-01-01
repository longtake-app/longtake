//! The one window: without a frame, see-through where the page draws nothing, and dark behind.

use tauri::{AppHandle, Manager, WebviewWindow, WebviewWindowBuilder, WindowEvent};
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Dwm::{
    DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_COLOR_DEFAULT, DWMWA_COLOR_NONE,
    DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND, DWMWCP_ROUND, DWMWINDOWATTRIBUTE,
    DWM_WINDOW_CORNER_PREFERENCE,
};

use crate::cast::caster::Caster;
use crate::cast::conversation::Order;
use crate::configuration::shipped;
use crate::engine::controller::Controller;
use crate::preview::maker::Previews;
use crate::renewal::Renewal;
use crate::settings::Settings;
use crate::shell::appearance;

pub const MAIN: &str = "main";
/// A test opens the window without taking the focus from whoever works on this PC.
const QUIET_VARIABLE: &str = "LONGTAKE_STARTS_QUIETLY";

pub fn build(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    let size = &shipped().window;
    let is_quiet = starts_quietly();
    let window = WebviewWindowBuilder::new(app, MAIN, Default::default())
        .title(app.package_info().name.clone())
        .inner_size(size.width, size.height)
        .min_inner_size(size.minimum_width, size.minimum_height)
        .center()
        .decorations(false)
        .transparent(true)
        .shadow(true)
        .browser_accelerator_keys(false)
        .visible(false)
        .focused(!is_quiet)
        .focusable(!is_quiet)
        .always_on_bottom(is_quiet)
        .skip_taskbar(is_quiet)
        .build()?;
    round_corners(&window);
    // Before the page is there Windows shows the window as it is, and that would be white.
    let backdrop = appearance::backdrop(&app.state::<Settings>());
    window.as_ref().window().set_background_color(Some(backdrop))?;
    window.show()?;
    let handle = app.clone();
    let changed = window.clone();
    window.on_window_event(move |event| match event {
        WindowEvent::CloseRequested { api, .. } => {
            api.prevent_close();
            leave(handle.clone(), false);
        }
        WindowEvent::Resized(_) => {
            draw_edge(&changed, edge_of(changed.is_fullscreen().unwrap_or_default()));
        }
        _ => {}
    });
    Ok(window)
}

/// The window is gone at once; what is to be remembered is written behind it, and a new version
/// that waits is put in.
pub fn leave(app: AppHandle, starts_again: bool) {
    if let Some(window) = app.get_webview_window(MAIN) {
        let _ = window.hide();
    }
    tauri::async_runtime::spawn(async move {
        app.state::<Caster>().order(Order::Stop);
        app.state::<Previews>().rest().await;
        app.state::<Controller>().stop(&app).await;
        app.state::<Renewal>().finish(starts_again);
        app.exit(0);
    });
}

pub fn handle(app: &AppHandle) -> Result<isize, String> {
    let window = app.get_webview_window(MAIN).ok_or("there is no window")?;
    window.hwnd().map(|handle| handle.0 as isize).map_err(|problem| problem.to_string())
}

pub fn show(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN) {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn starts_quietly() -> bool {
    std::env::var_os(QUIET_VARIABLE).is_some()
}

/// How Windows draws the edge of a window.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Edge {
    corners: DWM_WINDOW_CORNER_PREFERENCE,
    line: u32,
}

const IN_A_WINDOW: Edge = Edge { corners: DWMWCP_ROUND, line: DWMWA_COLOR_DEFAULT };
/// Otherwise a line stays around the film, and the desktop is seen behind the four corners.
const ON_THE_WHOLE_SCREEN: Edge = Edge { corners: DWMWCP_DONOTROUND, line: DWMWA_COLOR_NONE };

fn edge_of(is_fullscreen: bool) -> Edge {
    if is_fullscreen {
        ON_THE_WHOLE_SCREEN
    } else {
        IN_A_WINDOW
    }
}

pub fn round_corners(window: &WebviewWindow) {
    draw_edge(window, IN_A_WINDOW);
}

fn draw_edge(window: &WebviewWindow, edge: Edge) {
    let Ok(handle) = window.hwnd() else { return };
    let handle = HWND(handle.0.cast());
    tell(handle, DWMWA_WINDOW_CORNER_PREFERENCE, &edge.corners);
    tell(handle, DWMWA_BORDER_COLOR, &edge.line);
}

fn tell<Value>(handle: HWND, name: DWMWINDOWATTRIBUTE, value: &Value) {
    let size = size_of::<Value>() as u32;
    // SAFETY: the value is read during the call only, and its size is given with it.
    let _ = unsafe { DwmSetWindowAttribute(handle, name, (&raw const *value).cast(), size) };
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nothing_is_drawn_around_a_film_on_the_whole_screen() {
        let edge = edge_of(true);
        assert_eq!((edge.corners, edge.line), (DWMWCP_DONOTROUND, DWMWA_COLOR_NONE));
        assert_eq!(edge_of(false), IN_A_WINDOW);
    }
}
