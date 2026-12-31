//! Runs the installer and the uninstaller without a window of their own.

use std::os::windows::process::CommandExt;
use std::path::Path;
use std::process::{Child, Command};
use std::time::Instant;

use windows_registry::CURRENT_USER;

use super::configuration::shipped;
use super::work::Failure;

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
    let child = command.spawn().map_err(Failure::other)?;
    let began = Instant::now();
    while uninstaller.exists() || is_known_to_windows() {
        if began.elapsed() > words.longest() {
            return Err(give_up(child, "the uninstaller"));
        }
        look();
        std::thread::sleep(words.look_interval());
    }
    Ok(())
}

fn is_known_to_windows() -> bool {
    CURRENT_USER.open(&shipped().registry.entry).is_ok()
}

fn give_up(mut child: Child, name: &str) -> Failure {
    let _ = child.kill();
    Failure::Other(format!("{name} did not come to an end"))
}
