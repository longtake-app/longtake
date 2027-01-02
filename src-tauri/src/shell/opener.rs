//! Hands a page or a folder to the system, which opens it in the program that is meant for it.

use std::ffi::OsStr;
use std::path::Path;
use std::process::Command;

#[cfg(windows)]
const OPENER: &str = "explorer.exe";
#[cfg(windows)]
const SHOWS_IN_FOLDER: &str = "/select,";
#[cfg(target_os = "macos")]
const OPENER: &str = "/usr/bin/open";
#[cfg(target_os = "macos")]
const SHOWS_IN_FOLDER: &str = "-R";

pub fn open(what: impl AsRef<OsStr>) -> Result<(), String> {
    start(Command::new(OPENER).arg(what))
}

/// A folder is opened; a file is shown in the folder it lies in.
pub fn show(path: &Path) -> Result<(), String> {
    let mut opener = Command::new(OPENER);
    if path.is_file() {
        opener.arg(SHOWS_IN_FOLDER);
    }
    start(opener.arg(path))
}

fn start(opener: &mut Command) -> Result<(), String> {
    opener.spawn().map(drop).map_err(|problem| problem.to_string())
}
