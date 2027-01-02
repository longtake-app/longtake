//! A phone in the same home as a remote control, paired by a code on the screen.
//!
//! The phone opens a page of the website in its browser, so nothing has to be installed, and the
//! page connects to this PC itself. What the code holds stays behind the "#" of the address, which
//! a browser keeps to itself, so neither the website nor anybody else learns of it:
//!
//! * `door` listens only while somebody asked for it, in the home network alone, and answers only
//!   to those who know the secret of the code.
//! * `tunnel` is the encrypted way in: the browser knows the certificate of this PC from the code.
//! * `visitor` carries what is said through it.
//! * `channel` encrypts every word once more, with keys that are made for one connection. Nothing
//!   that was heard can be said again.
//! * `guests` knows the phones. A code works once and for two minutes, and everything is forgotten
//!   when the program ends: nothing of it is written down.
//! * `words` lists all that a phone can ask. There is no word for files, folders or settings.

#[cfg(windows)]
mod adapters;
#[cfg(target_os = "macos")]
#[path = "mac/adapters.rs"]
mod adapters;
pub mod channel;
pub mod commands;
pub mod configuration;
pub mod conversation;
pub mod door;
pub mod guests;
pub mod network;
pub mod phones;
pub mod scene;
#[cfg(test)]
mod trial_phone;
pub mod tunnel;
pub mod visitor;
pub mod words;
