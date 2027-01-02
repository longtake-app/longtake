//! A phone in the same home as a remote control, paired by a code on the screen.
//!
//! The phone opens a page of this program in its browser, so nothing has to be installed. What the
//! code holds stays behind the "#" of the address, which a browser keeps to itself:
//!
//! * `door` listens only while somebody asked for it, in the home network alone, and is careful
//!   about who knocks.
//! * `channel` encrypts every word with keys that are made for one connection. Whoever listens in
//!   the network hears noise, and nothing that was heard can be said again.
//! * `guests` knows the phones. A code works once and for two minutes, and everything is forgotten
//!   when the program ends: nothing of it is written down.
//! * `words` lists all that a phone can ask. There is no word for files, folders or settings.

pub mod channel;
pub mod commands;
pub mod configuration;
pub mod conversation;
pub mod door;
pub mod guests;
pub mod network;
pub mod pages;
pub mod phones;
pub mod scene;
pub mod words;
