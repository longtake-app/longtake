//! Small pictures of a film: for the seek bar, and for the films on the welcome page.
//!
//! A second mpv without a window makes them. It is started when the first one is asked for and
//! ends after a rest, so it costs nothing while nobody seeks.

pub mod maker;
pub mod pages;
