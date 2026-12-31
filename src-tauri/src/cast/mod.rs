//! Plays a film on a television in the same home, one that takes Google Cast.
//!
//! The television fetches the film from this PC. What it can play itself it gets as it is; the rest
//! the person's own mpv converts while it plays, with the subtitles drawn into the picture. The
//! door for this is open only while something is cast, only to that television, and for one film.

pub mod caster;
pub mod commands;
pub mod configuration;
pub mod conversation;
pub mod discovery;
pub mod encoder;
pub mod link;
pub mod messages;
pub mod server;
