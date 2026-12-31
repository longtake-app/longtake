//! The engine is the person's own mpv, run as a program of its own and drawn into this window.
//!
//! Nothing of its picture passes through here: colour, HDR, upscaling and every filter are what
//! mpv and its mpv.conf make of them.

pub mod commands;
pub mod configuration;
pub mod connection;
pub mod controller;
pub mod gate;
pub mod launch;
pub mod listening;
pub mod locate;
pub mod news;
pub mod opening;
pub mod personal_pipe;
pub mod surface;
pub mod together;
pub mod updates;
