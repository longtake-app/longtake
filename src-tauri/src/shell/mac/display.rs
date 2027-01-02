//! What macOS says about the screen a window is on.

use objc2_app_kit::NSWindow;
use tauri::AppHandle;
use tokio::sync::oneshot;

/// How many times brighter than usual white a screen without HDR can be.
const USUAL: f64 = 1.0;

/// None when the screen is not known. macOS has no switch for HDR: a screen that can show it does.
pub async fn shows_hdr(app: &AppHandle, window: isize) -> Option<bool> {
    let (answer, answered) = oneshot::channel();
    let ask = move || {
        let _ = answer.send(brightest(window));
    };
    app.run_on_main_thread(ask).ok()?;
    answered.await.ok().flatten().map(|brightest| brightest > USUAL)
}

/// Windows and screens may be asked on the main thread only.
fn brightest(window: isize) -> Option<f64> {
    // SAFETY: the one window of this program, which is there as long as its loop runs.
    let window = unsafe { (window as *const NSWindow).as_ref() }?;
    let screen = window.screen()?;
    Some(screen.maximumPotentialExtendedDynamicRangeColorComponentValue())
}
