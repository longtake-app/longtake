//! Puts mpv in along with the program, through the package manager of Windows.
//!
//! winget says nothing about how far it is, but it says where it fetches from, and the file grows
//! in its folder until it gets its final name.

use std::fs;
use std::io::{BufRead, BufReader};
use std::os::windows::process::CommandExt;
use std::path::PathBuf;
use std::process::{ChildStdout, Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;

use super::configuration::shipped;
use super::work::{Progress, Step, Watch};
use crate::engine::updates;
use crate::extensions::sources::web;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const ARRIVING: &str = "tmp";
const ADDRESS: &str = "https://github.com/";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Added {
    NotAsked,
    Done,
    Cancelled,
    Failed,
}

fn manager(arguments: impl IntoIterator<Item = String>) -> Command {
    let mut command = Command::new(updates::package_manager());
    command.args(arguments).stdin(Stdio::null()).creation_flags(CREATE_NO_WINDOW);
    command
}

pub fn is_possible() -> bool {
    let asked = manager(["--version".to_string()]).output();
    asked.is_ok_and(|answer| answer.status.success())
}

pub fn add(watch: &Watch) -> Added {
    // What an attempt that was cut off left there would look like a file that is whole.
    forget_download();
    let mut command = manager(updates::adding_arguments());
    let started = command.stdout(Stdio::piped()).stderr(Stdio::null()).spawn();
    let Ok(mut child) = started else { return Added::Failed };
    let whole = Arc::new(AtomicU64::new(0));
    if let Some(output) = child.stdout.take() {
        let whole = whole.clone();
        std::thread::spawn(move || listen(output, &whole));
    }
    loop {
        match child.try_wait() {
            Ok(Some(status)) if status.success() => return Added::Done,
            Ok(None) => (),
            _ => return Added::Failed,
        }
        let (fetched, is_whole) = arrived();
        if is_whole {
            // From here on the installer of mpv works: it is not cut off, but taken out afterwards.
            watch.tell(Step::EngineAdding, 0.0);
        } else if watch.is_cancelled() {
            let _ = child.kill();
            let _ = child.wait();
            forget_download();
            return Added::Cancelled;
        } else {
            let whole = whole.load(Ordering::Acquire);
            let share = if whole == 0 { 0.0 } else { fetched as f64 / whole as f64 };
            let share = share.min(1.0);
            (watch.tell)(Progress { step: Step::EngineFetching, share, fetched, whole });
        }
        std::thread::sleep(shipped().installer.look_interval());
    }
}

pub fn remove() {
    let arguments = shipped().engine.remove_arguments.iter();
    let arguments = arguments.map(|each| each.replace("{package}", updates::package()));
    if let Err(problem) = manager(arguments).output() {
        eprintln!("mpv could not be taken out again: {problem}");
    }
}

/// Reads to the end, so that the package manager never waits for somebody to listen.
fn listen(output: ChildStdout, whole: &AtomicU64) {
    for line in BufReader::new(output).lines().map_while(Result::ok) {
        let Some(address) = address_in(&line) else { continue };
        if let Ok(Some(size)) = web::size_of(address) {
            whole.store(size, Ordering::Release);
        }
    }
}

/// The words around it are in the language of Windows, the address is not.
fn address_in(line: &str) -> Option<&str> {
    line.split_whitespace().find(|word| word.starts_with(ADDRESS) && word.contains("/download/"))
}

/// The folders winget keeps for this package, one for each version.
fn downloads() -> Vec<PathBuf> {
    let place = std::env::temp_dir().join(&shipped().engine.folder);
    let entries = fs::read_dir(place).into_iter().flatten().flatten();
    let is_ours = |name: &str| name.starts_with(updates::package());
    entries
        .filter(|entry| entry.file_name().to_str().is_some_and(is_ours))
        .map(|entry| entry.path())
        .collect()
}

/// How much is there, and whether it is the whole file.
fn arrived() -> (u64, bool) {
    let files = downloads().into_iter().filter_map(|folder| fs::read_dir(folder).ok());
    let sizes = files.flatten().flatten().filter_map(|entry| {
        let is_whole = entry.path().extension().is_none_or(|ending| ending != ARRIVING);
        Some((entry.metadata().ok()?.len(), is_whole))
    });
    sizes.max().unwrap_or_default()
}

fn forget_download() {
    for folder in downloads() {
        let _ = fs::remove_dir_all(folder);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Without it winget asks the store as well, and gives up when only that one does not answer.
    #[test]
    fn winget_looks_only_where_mpv_is() {
        let removing = shipped().engine.remove_arguments.clone();
        for arguments in [updates::adding_arguments(), removing] {
            assert!(
                arguments.windows(2).any(|pair| pair == ["--source", "winget"]),
                "{arguments:?}"
            );
        }
    }

    #[test]
    fn the_address_is_found_in_every_language() {
        let address = "https://github.com/one/two/releases/download/v1/mpv.exe";
        assert_eq!(address_in(&format!("Downloading {address}")), Some(address));
        assert_eq!(address_in(&format!("  {address}  กำลังดาวน์โหลด")), Some(address));
        assert_eq!(address_in("Homepage: https://github.com/one/two"), None);
        assert!(web::is_known(address));
    }
}
