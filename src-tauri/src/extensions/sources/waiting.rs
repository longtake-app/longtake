//! The folder in which something fetched waits for the person's answer.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};

const FOLDER: &str = "waiting-extensions";

/// An empty folder. What waited before was not wanted, and goes.
pub fn next(data: &Path) -> Result<PathBuf, String> {
    static NUMBER: AtomicU32 = AtomicU32::new(0);
    let all = data.join(FOLDER);
    let _ = fs::remove_dir_all(&all);
    let folder = all.join(NUMBER.fetch_add(1, Ordering::Relaxed).to_string());
    fs::create_dir_all(&folder).map_err(|problem| problem.to_string())?;
    Ok(folder)
}
