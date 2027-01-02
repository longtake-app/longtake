//! Whether the screen the window is on shows HDR now. That changes while a film plays: the system
//! is switched by the person or by another program, or the window moves to another screen.

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use super::{display, window};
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
        let is_hdr = display::shows_hdr(&app, window).await;
        let seen = is_hdr.map(|is_hdr| Screen { is_hdr });
        if seen.is_some() && seen != told {
            told = seen;
            let _ = app.emit(CHANGED, seen);
        }
    }
}
