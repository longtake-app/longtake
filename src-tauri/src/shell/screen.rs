//! Whether the screen the window is on shows HDR now. That changes while a film plays: Windows is
//! switched by the person or by another program, or the window moves to another screen.

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use windows::core::Interface;
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Dxgi::Common::DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020;
use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1, IDXGIOutput6};
use windows::Win32::Graphics::Gdi::{MonitorFromWindow, HMONITOR, MONITOR_DEFAULTTONEAREST};

use super::window;
use crate::configuration::shipped;
use crate::engine::controller::Controller;

const CHANGED: &str = "screen-changed";

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Screen {
    is_hdr: bool,
}

/// Looks only while a film plays, and tells the page about changes.
pub async fn follow(app: AppHandle) {
    let mut told = None;
    loop {
        tokio::time::sleep(shipped().screen.look_interval()).await;
        if app.state::<Controller>().film().is_none() {
            told = None;
            continue;
        }
        let Ok(window) = window::handle(&app) else { continue };
        let seen = look(window);
        if seen.is_some() && seen != told {
            told = seen;
            let _ = app.emit(CHANGED, seen);
        }
    }
}

fn look(window: isize) -> Option<Screen> {
    // SAFETY: a window that is gone only leads to the nearest screen.
    let monitor = unsafe { MonitorFromWindow(HWND(window as *mut _), MONITOR_DEFAULTTONEAREST) };
    outputs()
        .ok()?
        .into_iter()
        .find_map(|(place, is_hdr)| (place == monitor).then_some(Screen { is_hdr }))
}

/// Asked of a new factory every time: an old one goes on telling how things were.
fn outputs() -> windows::core::Result<Vec<(HMONITOR, bool)>> {
    let mut found = Vec::new();
    // SAFETY: plain questions to objects that are held while they are asked.
    unsafe {
        let factory: IDXGIFactory1 = CreateDXGIFactory1()?;
        let adapters = (0..).map_while(|number| factory.EnumAdapters1(number).ok());
        for adapter in adapters {
            let outputs = (0..).map_while(|number| adapter.EnumOutputs(number).ok());
            for output in outputs {
                let facts = output.cast::<IDXGIOutput6>()?.GetDesc1()?;
                let is_hdr = facts.ColorSpace == DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020;
                found.push((facts.Monitor, is_hdr));
            }
        }
    }
    Ok(found)
}
