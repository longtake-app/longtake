//! Where extensions can be fetched from: a list that was looked through, and any project on GitHub.
//!
//! Whatever is fetched first lies in a waiting folder. The person sees what it is and what it may
//! do, and only then is it installed the same way as a folder of their own.

pub mod adoption;
pub mod catalogue;
pub mod commands;
pub mod github;
pub mod origin;
pub mod updates;
pub mod waiting;
pub mod web;
