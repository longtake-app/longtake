//! Extensions: what a person can add to the player and take away again.
//!
//! There are three kinds. A panel is a page of its own in the side panel, shut in and allowed only
//! what it asked for. An effect is a shader for the picture. A script runs inside mpv with every
//! right mpv has, which the person is told before it is let in.

pub mod commands;
pub mod installer;
pub mod manifest;
pub mod pages;
pub mod personal;
pub mod registry;
pub mod sources;
pub mod store;
pub mod subtitles;
