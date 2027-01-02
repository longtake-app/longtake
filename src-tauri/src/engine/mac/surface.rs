//! Where the picture of mpv goes. On a Mac one program cannot draw into the window of another, so
//! mpv opens a window of its own for now: docs/MAC.md says what this needs to become.

use super::configuration::EngineConfiguration;

pub fn argument(_window: isize) -> Option<String> {
    None
}

/// There is nothing to wait for yet.
pub async fn settle(_window: isize, _process: u32, _configuration: &EngineConfiguration) -> bool {
    true
}
