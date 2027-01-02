//! Puts mpv's picture under the page: both are children of the main window, and the page, which
//! is see-through where it draws nothing, has to be the upper one.

use windows::core::PCWSTR;
use windows::Win32::Foundation::HWND;
use windows::Win32::UI::WindowsAndMessaging::{
    FindWindowExW, GetWindowThreadProcessId, SetWindowPos, HWND_BOTTOM, SWP_NOACTIVATE, SWP_NOMOVE,
    SWP_NOSIZE,
};

use super::configuration::EngineConfiguration;

/// Tells mpv which window to draw into.
pub fn argument(window: isize) -> Option<String> {
    // mpv reads the handle as an unsigned number of 32 bits.
    Some(format!("--wid={}", window as u32))
}

/// Waits until the engine has made its window, and puts it below the page.
pub async fn settle(window: isize, process: u32, configuration: &EngineConfiguration) -> bool {
    for _ in 0..configuration.surface_attempts {
        if lower(window, process, &configuration.surface_class_name) {
            return true;
        }
        tokio::time::sleep(configuration.surface_pause()).await;
    }
    false
}

fn lower(window: isize, process: u32, class_name: &str) -> bool {
    let class: Vec<u16> = class_name.encode_utf16().chain([0]).collect();
    let parent = HWND(window as *mut _);
    let mut previous = None;
    // SAFETY: only handles that Windows gave are passed on, and a stale one makes a call fail.
    unsafe {
        while let Ok(surface) =
            FindWindowExW(Some(parent), previous, PCWSTR(class.as_ptr()), PCWSTR::null())
        {
            let mut owner = 0;
            GetWindowThreadProcessId(surface, Some(&mut owner));
            if owner == process {
                let flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
                return SetWindowPos(surface, Some(HWND_BOTTOM), 0, 0, 0, 0, flags).is_ok();
            }
            previous = Some(surface);
        }
    }
    false
}
