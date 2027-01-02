//! Where the picture of mpv goes. On a Mac one program cannot draw into the window of another, so
//! mpv is told nothing of ours: `inside` takes its picture and draws it below the page.

use super::configuration::EngineConfiguration;

pub fn argument(_window: isize) -> Option<String> {
    None
}

/// The canvas lies where it belongs from the beginning.
pub async fn settle(_window: isize, _process: u32, _configuration: &EngineConfiguration) -> bool {
    true
}
