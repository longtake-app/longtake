//! The program around the engine: its window, its places on the disk and how a film is opened.
//! What only one system knows stands twice: here for Windows, and in `mac` for a Mac.

pub mod appearance;
pub mod commands;
pub mod console;
pub mod media_orders;
pub mod opener;
pub mod places;
pub mod playing;
pub mod report;
pub mod screen;
pub mod taskbar;
pub mod window;

#[cfg(windows)]
pub mod default_player;
#[cfg(target_os = "macos")]
#[path = "mac/default_player.rs"]
pub mod default_player;

#[cfg(windows)]
pub mod display;
#[cfg(target_os = "macos")]
#[path = "mac/display.rs"]
pub mod display;

#[cfg(windows)]
pub mod edge;
#[cfg(target_os = "macos")]
#[path = "mac/edge.rs"]
pub mod edge;

#[cfg(windows)]
pub mod events;
#[cfg(target_os = "macos")]
#[path = "mac/events.rs"]
pub mod events;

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
pub mod store_package;
#[cfg(target_os = "macos")]
#[path = "mac/store_package.rs"]
pub mod store_package;

#[cfg(windows)]
pub mod system;
#[cfg(target_os = "macos")]
#[path = "mac/system.rs"]
pub mod system;

#[cfg(target_os = "macos")]
#[path = "mac/menu.rs"]
pub mod menu;
