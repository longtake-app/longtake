//! The window as Windows knows it: its handle, its corners and the line around it.

use tauri::utils::config::Color;
use tauri::{AppHandle, WebviewWindow, WebviewWindowBuilder, Wry};
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Dwm::{
    DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_COLOR_DEFAULT, DWMWA_COLOR_NONE,
    DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND, DWMWCP_ROUND, DWMWINDOWATTRIBUTE,
    DWM_WINDOW_CORNER_PREFERENCE,
};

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

/// Without the frame of Windows: the page draws the buttons itself.
pub fn dress<'a>(
    builder: WebviewWindowBuilder<'a, Wry, AppHandle>,
) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    builder.decorations(false)
}

/// The buttons belong to the page here.
pub fn show_buttons(_window: &WebviewWindow, _is_shown: bool) {}

/// The number by which Windows and mpv know the window.
pub fn handle(window: &WebviewWindow) -> tauri::Result<isize> {
    window.hwnd().map(|handle| handle.0 as isize)
}

/// The buttons of the page are in its colours already.
pub fn suit(_window: &WebviewWindow, _backdrop: Color) {}

pub fn draw(window: &WebviewWindow, is_fullscreen: bool) {
    let edge = edge_of(is_fullscreen);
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
