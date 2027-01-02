//! The program around the engine: its window, its places on the disk and how a film is opened.
//! What only one system knows stands twice: here for Windows, and in `mac` for a Mac.

pub mod appearance;
pub mod commands;
pub mod console;
pub mod opener;
pub mod places;
pub mod playing;
pub mod report;
pub mod window;

#[cfg(windows)]
pub mod default_player;
#[cfg(target_os = "macos")]
#[path = "mac/default_player.rs"]
pub mod default_player;

#[cfg(windows)]
pub mod edge;
#[cfg(target_os = "macos")]
#[path = "mac/edge.rs"]
pub mod edge;

#[cfg(windows)]
pub mod fonts;
#[cfg(target_os = "macos")]
#[path = "mac/fonts.rs"]
pub mod fonts;

#[cfg(windows)]
pub mod media_controls;
#[cfg(target_os = "macos")]
#[path = "mac/media_controls.rs"]
pub mod media_controls;

#[cfg(windows)]
pub mod screen;
#[cfg(target_os = "macos")]
#[path = "mac/screen.rs"]
pub mod screen;

#[cfg(windows)]
pub mod store_package;
#[cfg(target_os = "macos")]
#[path = "mac/store_package.rs"]
pub mod store_package;

#[cfg(windows)]
pub mod system;
#[cfg(target_os = "macos")]
#[path = "mac/system.rs"]
pub mod system;
