//! The engine is the person's own mpv, run as a program of its own and drawn into this window.
//!
//! Nothing of its picture passes through here: colour, HDR, upscaling and every filter are what
//! mpv and its mpv.conf make of them.

pub mod commands;
pub mod configuration;
pub mod connection;
pub mod controller;
pub mod gate;
#[cfg(target_os = "macos")]
#[path = "mac/inside/mod.rs"]
mod inside;
pub mod launch;
pub mod listening;
pub mod locate;
pub mod news;
pub mod opening;
pub mod personal_pipe;
#[cfg(windows)]
pub mod pipe;
#[cfg(target_os = "macos")]
#[path = "mac/pipe.rs"]
pub mod pipe;
#[cfg(windows)]
pub mod process;
#[cfg(target_os = "macos")]
#[path = "mac/process.rs"]
pub mod process;
#[cfg(windows)]
pub mod surface;
#[cfg(target_os = "macos")]
#[path = "mac/surface.rs"]
pub mod surface;
#[cfg(windows)]
pub mod together;
#[cfg(target_os = "macos")]
#[path = "mac/together.rs"]
pub mod together;
pub mod updates;
