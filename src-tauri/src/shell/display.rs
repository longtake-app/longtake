//! What Windows says about the screen a window is on.

use tauri::AppHandle;
use windows::core::Interface;
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Dxgi::Common::DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020;
use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1, IDXGIOutput6};
use windows::Win32::Graphics::Gdi::{MonitorFromWindow, HMONITOR, MONITOR_DEFAULTTONEAREST};

/// None when the screen is not known.
pub async fn shows_hdr(_app: &AppHandle, window: isize) -> Option<bool> {
    // SAFETY: a window that is gone only leads to the nearest screen.
    let monitor = unsafe { MonitorFromWindow(HWND(window as *mut _), MONITOR_DEFAULTTONEAREST) };
    let mut outputs = outputs().ok()?.into_iter();
    outputs.find_map(|(place, is_hdr)| (place == monitor).then_some(is_hdr))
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
