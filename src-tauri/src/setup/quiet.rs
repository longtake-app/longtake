//! Runs the installer and the uninstaller without a window of their own.

use std::fs::{self, DirEntry};
use std::os::windows::process::CommandExt;
use std::path::Path;
use std::process::{Child, Command};
use std::time::{Instant, SystemTime};

use windows_registry::CURRENT_USER;

use super::configuration::shipped;
use super::work::Failure;

/// How NSIS names the folder with the copy, and how often it is asked for while the copy ends.
const COPY: &str = "~nsu";
const COPY_TRIES: usize = 40;

/// Calls `look` again and again until the installer is through.
pub fn install(
    installer: &Path,
    folder: &Path,
    is_update: bool,
    mut look: impl FnMut(),
) -> Result<(), Failure> {
    let words = &shipped().installer;
    let mut command = Command::new(installer);
    command.arg(&words.quiet);
    if is_update {
        command.arg(&words.update);
    }
    // The folder comes last and without quotes, whatever is in its name: so the installer wants it.
    command.raw_arg(format!("{}{}", words.folder, folder.display()));
    let mut child = command.spawn().map_err(Failure::other)?;
    let began = Instant::now();
    loop {
        if let Some(status) = child.try_wait().map_err(Failure::other)? {
            let problem = || Failure::Other(format!("the installer ended with {status}"));
            return status.success().then_some(()).ok_or_else(problem);
        }
        if began.elapsed() > words.longest() {
            return Err(give_up(child, "the installer"));
        }
        look();
        std::thread::sleep(words.look_interval());
    }
}

/// The uninstaller goes on in a copy of itself, so what counts is that everything is gone.
pub fn uninstall(
    uninstaller: &Path,
    removes_data: bool,
    mut look: impl FnMut(),
) -> Result<(), Failure> {
    let words = &shipped().installer;
    let mut command = Command::new(uninstaller);
    command.arg(&words.quiet);
    if removes_data {
        command.arg(&words.remove_data);
    }
    let started = SystemTime::now();
    let child = command.spawn().map_err(Failure::other)?;
    let began = Instant::now();
    while uninstaller.exists() || is_known_to_windows() {
        if began.elapsed() > words.longest() {
            return Err(give_up(child, "the uninstaller"));
        }
        look();
        std::thread::sleep(words.look_interval());
    }
    forget_copies(started);
    Ok(())
}

/// The uninstaller works in a copy of itself that Windows would clear away at the next start.
fn forget_copies(started: SystemTime) {
    let is_ours = |entry: &DirEntry| {
        let name = entry.file_name();
        let is_copy = name.to_str().is_some_and(|name| name.starts_with(COPY));
        is_copy && entry.metadata().and_then(|facts| facts.modified()).is_ok_and(|at| at >= started)
    };
    let find = || {
        let entries = fs::read_dir(std::env::temp_dir()).into_iter().flatten().flatten();
        entries.filter(is_ours).map(|entry| entry.path())
    };
    for _ in 0..COPY_TRIES {
        find().for_each(|copy| drop(fs::remove_dir_all(copy)));
        if find().next().is_none() {
            return;
        }
        std::thread::sleep(shipped().installer.look_interval());
    }
}

fn is_known_to_windows() -> bool {
    CURRENT_USER.open(&shipped().registry.entry).is_ok()
}

fn give_up(mut child: Child, name: &str) -> Failure {
    let _ = child.kill();
    Failure::Other(format!("{name} did not come to an end"))
}
