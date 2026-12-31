//! New versions of this program itself: looked for, fetched, proven to be ours, and put in when the
//! window is closed.

pub mod commands;
mod release;
#[cfg(test)]
mod release_tests;

use std::collections::BTreeMap;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Mutex, OnceLock, PoisonError};

use serde::Deserialize;

const SHIPPED: &str = include_str!("../../../config/program-update.json");
const INSTALLER: &str = "new-version.exe";
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RenewalConfiguration {
    /// Without it nothing can be proven, so nothing is offered.
    public_key: Option<String>,
    channels: BTreeMap<String, String>,
    quiet_arguments: Vec<String>,
    start_again_argument: String,
    uninstaller: String,
}

fn shipped() -> &'static RenewalConfiguration {
    static CONFIGURATION: OnceLock<RenewalConfiguration> = OnceLock::new();
    CONFIGURATION.get_or_init(|| {
        serde_json::from_str(SHIPPED).expect("config/program-update.json is part of the program")
    })
}

/// A program that was only unpacked or built here has no installer that could renew it.
pub fn is_possible() -> bool {
    let program = std::env::current_exe().unwrap_or_default();
    let uninstaller = program.with_file_name(&shipped().uninstaller);
    shipped().public_key.is_some() && uninstaller.is_file()
}

/// The version that waits for the window to be closed.
#[derive(Default)]
pub struct Renewal(Mutex<Option<PathBuf>>);

impl Renewal {
    fn keep(&self, folder: &Path, installer: &[u8]) -> Result<(), String> {
        std::fs::create_dir_all(folder).map_err(|problem| problem.to_string())?;
        let file = folder.join(INSTALLER);
        std::fs::write(&file, installer).map_err(|problem| problem.to_string())?;
        *self.0.lock().unwrap_or_else(PoisonError::into_inner) = Some(file);
        Ok(())
    }

    /// The last thing the program does. The installer waits until it is gone.
    pub fn finish(&self, starts_again: bool) {
        let waiting = self.0.lock().unwrap_or_else(PoisonError::into_inner).take();
        let Some(file) = waiting else { return };
        let mut command = Command::new(file);
        command.args(&shipped().quiet_arguments).creation_flags(CREATE_NO_WINDOW);
        if starts_again {
            command.arg(&shipped().start_again_argument);
        }
        let _ = command.spawn();
    }
}
