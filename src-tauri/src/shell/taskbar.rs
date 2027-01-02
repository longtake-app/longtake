//! How far the film is, on the icon of the program in the taskbar, or in the Dock of a Mac.

use serde::Deserialize;
use tauri::window::{ProgressBarState, ProgressBarStatus};
use tauri::WebviewWindow;

const WHOLE: u64 = 100;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    percent: u64,
    is_paused: bool,
}

/// Nothing for a film that was closed, or for somebody who does not want it.
#[tauri::command]
pub fn taskbar_progress_show(
    window: WebviewWindow,
    progress: Option<Progress>,
) -> Result<(), String> {
    window.set_progress_bar(state_of(progress)).map_err(|problem| problem.to_string())
}

/// Windows draws a film that stands still in yellow.
fn state_of(progress: Option<Progress>) -> ProgressBarState {
    let Some(Progress { percent, is_paused }) = progress else {
        return ProgressBarState { status: Some(ProgressBarStatus::None), progress: None };
    };
    let status = if is_paused { ProgressBarStatus::Paused } else { ProgressBarStatus::Normal };
    ProgressBarState { status: Some(status), progress: Some(percent.min(WHOLE)) }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn told(percent: u64, is_paused: bool) -> (String, Option<u64>) {
        let ProgressBarState { status, progress } = state_of(Some(Progress { percent, is_paused }));
        (format!("{:?}", status.unwrap()), progress)
    }

    #[test]
    fn the_icon_shows_how_far_the_film_is_and_whether_it_stands_still() {
        assert_eq!(told(40, false), ("Normal".into(), Some(40)));
        assert_eq!(told(40, true), ("Paused".into(), Some(40)));
        assert_eq!(told(400, false).1, Some(100));
    }

    #[test]
    fn nothing_is_left_on_the_icon_of_a_closed_film() {
        let ProgressBarState { status, progress } = state_of(None);
        assert!(matches!(status, Some(ProgressBarStatus::None)) && progress.is_none());
    }
}
