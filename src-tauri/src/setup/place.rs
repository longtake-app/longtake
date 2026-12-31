//! The folder the program goes into: ours alone, writable, and with enough room.

use std::fs;
use std::path::{Path, PathBuf};

use windows::core::HSTRING;
use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;

use super::configuration::shipped;
use super::work::Failure;

const TRIAL: &str = "longtake-trial";

/// Somebody may choose the folder of their films: ours goes into it then, and not among them.
pub fn own_folder(chosen: &Path) -> PathBuf {
    let is_ours = |name: &String| chosen.join(name).is_file();
    let configuration = shipped();
    let is_empty = fs::read_dir(chosen).map_or(true, |mut entries| entries.next().is_none());
    if is_empty || is_ours(&configuration.program) || is_ours(&configuration.uninstaller) {
        return chosen.to_path_buf();
    }
    chosen.join(&configuration.program_folder)
}

/// Leaves nothing behind, whatever it finds out.
pub fn prove(folder: &Path) -> Result<(), Failure> {
    let missing = folder.ancestors().take_while(|each| !each.exists()).count();
    let tried = fs::create_dir_all(folder)
        .and_then(|()| fs::write(folder.join(TRIAL), []))
        .and_then(|()| fs::remove_file(folder.join(TRIAL)));
    let free = free_bytes(folder);
    for made in folder.ancestors().take(missing) {
        let _ = fs::remove_dir(made);
    }
    if tried.is_err() {
        return Err(Failure::NotWritable);
    }
    if free.is_some_and(|free| free < shipped().needed_bytes) {
        return Err(Failure::NoRoom);
    }
    Ok(())
}

fn free_bytes(folder: &Path) -> Option<u64> {
    let mut free = 0;
    // SAFETY: the one place that is written to outlives the call.
    let answer = unsafe {
        GetDiskFreeSpaceExW(&HSTRING::from(folder.as_os_str()), Some(&raw mut free), None, None)
    };
    answer.is_ok().then_some(free)
}

/// Only what the installer brings, and the folder itself when nothing else is in it.
pub fn clear(folder: &Path) {
    for part in &shipped().parts {
        let part = folder.join(part);
        let _ = if part.is_dir() { fs::remove_dir_all(&part) } else { fs::remove_file(&part) };
    }
    let _ = fs::remove_dir(folder);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;

    #[test]
    fn films_stay_among_themselves() {
        let folder = TestFolder::new("setup-place");
        assert_eq!(own_folder(&folder.0), folder.0);
        fs::write(folder.0.join("Film.mkv"), "film").unwrap();
        assert_eq!(own_folder(&folder.0), folder.0.join("Longtake"));
        fs::write(folder.0.join("longtake.exe"), "program").unwrap();
        assert_eq!(own_folder(&folder.0), folder.0, "a copy is there already");
    }

    #[test]
    fn clearing_leaves_what_is_not_ours() {
        let folder = TestFolder::new("setup-clear");
        fs::create_dir_all(folder.0.join("extensions/one")).unwrap();
        fs::write(folder.0.join("longtake.exe"), "program").unwrap();
        fs::write(folder.0.join("Film.mkv"), "film").unwrap();
        clear(&folder.0);
        let left: Vec<_> = fs::read_dir(&folder.0).unwrap().flatten().collect();
        assert_eq!(left.len(), 1);
        assert_eq!(left[0].file_name(), "Film.mkv");
    }

    #[test]
    fn a_trial_leaves_no_folder_behind() {
        let folder = TestFolder::new("setup-trial");
        let deep = folder.0.join("one/two");
        assert!(prove(&deep).is_ok());
        assert!(!folder.0.join("one").exists());
        assert!(folder.0.exists());
    }
}
