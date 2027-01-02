//! The window as macOS knows it. Corners, shadow and the three buttons are drawn by the system.

use objc2_app_kit::{NSWindow, NSWindowButton};
use tauri::utils::config::Color;
use tauri::{
    AppHandle, LogicalPosition, Theme, TitleBarStyle, WebviewWindow, WebviewWindowBuilder, Wry,
};

/// In the middle of the title bar of the page, whose height is `--title-bar-height`.
const BUTTONS: LogicalPosition<f64> = LogicalPosition { x: 16.0, y: 25.0 };

/// The buttons of the system stand over the page, which leaves room for them.
pub fn dress<'a>(
    builder: WebviewWindowBuilder<'a, Wry, AppHandle>,
) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    let builder = builder.decorations(true).title_bar_style(TitleBarStyle::Overlay);
    builder.hidden_title(true).traffic_light_position(BUTTONS)
}

/// They go with the other controls while a film plays. To be called on the main thread.
pub fn show_buttons(window: &WebviewWindow, is_shown: bool) {
    let Ok(window) = window.ns_window() else { return };
    // SAFETY: the one window of this program, which is there as long as its loop runs.
    let Some(window) = (unsafe { window.cast::<NSWindow>().as_ref() }) else { return };
    for name in
        [NSWindowButton::CloseButton, NSWindowButton::MiniaturizeButton, NSWindowButton::ZoomButton]
    {
        if let Some(button) = window.standardWindowButton(name) {
            button.setHidden(!is_shown);
        }
    }
}

/// The address of the `NSWindow`.
pub fn handle(window: &WebviewWindow) -> tauri::Result<isize> {
    window.ns_window().map(|window| window as isize)
}

pub fn draw(_window: &WebviewWindow, _is_fullscreen: bool) {}

/// The three buttons are drawn for a dark or a light window, whatever the rest of the Mac is.
pub fn suit(window: &WebviewWindow, backdrop: Color) {
    let _ = window.set_theme(Some(if is_dark(backdrop) { Theme::Dark } else { Theme::Light }));
}

fn is_dark(Color(red, green, blue, _): Color) -> bool {
    red.max(green).max(blue) < u8::MAX / 2
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_buttons_suit_the_theme() {
        assert!(is_dark(Color(0x0c, 0x0b, 0x0f, u8::MAX)));
        assert!(!is_dark(Color(0xf4, 0xef, 0xe6, u8::MAX)));
    }
}
