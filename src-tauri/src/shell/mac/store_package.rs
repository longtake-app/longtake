//! The copy from the Microsoft Store exists on Windows only.

use std::path::PathBuf;

pub fn application() -> Option<String> {
    None
}

pub fn data_folder() -> Option<PathBuf> {
    None
}
