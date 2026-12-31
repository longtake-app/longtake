//! The files of the version that is replaced, kept until the new one is whole.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use windows_registry::{Value, CURRENT_USER};

use super::configuration::shipped;

const NAME: &str = "longtake-before";

pub struct Shelter {
    kept: PathBuf,
    folder: PathBuf,
    entry: Vec<(String, Value)>,
}

impl Shelter {
    pub fn take(folder: &Path) -> io::Result<Self> {
        Self::take_into(std::env::temp_dir().join(NAME), folder)
    }

    fn take_into(kept: PathBuf, folder: &Path) -> io::Result<Self> {
        // What an attempt that was cut off left there.
        let _ = fs::remove_dir_all(&kept);
        fs::create_dir_all(&kept)?;
        let entry = read_entry();
        let shelter = Self { kept, folder: folder.to_path_buf(), entry };
        for part in &shipped().parts {
            copy(&folder.join(part), &shelter.kept.join(part))?;
        }
        Ok(shelter)
    }

    pub fn put_back(&self) -> io::Result<()> {
        for part in &shipped().parts {
            let there = self.folder.join(part);
            let _ = if there.is_dir() { fs::remove_dir_all(&there) } else { Ok(()) };
            copy(&self.kept.join(part), &there)?;
        }
        if self.entry.is_empty() {
            return Ok(());
        }
        let entry = CURRENT_USER.create(&shipped().registry.entry).map_err(io::Error::other)?;
        for (name, value) in &self.entry {
            entry.set_value(name, value).map_err(io::Error::other)?;
        }
        Ok(())
    }
}

impl Drop for Shelter {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.kept);
    }
}

fn read_entry() -> Vec<(String, Value)> {
    let entry = CURRENT_USER.open(&shipped().registry.entry);
    entry.and_then(|entry| Ok(entry.values()?.collect())).unwrap_or_default()
}

/// Something that is not there needs no copy.
fn copy(from: &Path, to: &Path) -> io::Result<()> {
    if from.is_file() {
        return fs::copy(from, to).map(drop);
    }
    if !from.is_dir() {
        return Ok(());
    }
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        copy(&entry.path(), &to.join(entry.file_name()))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;

    #[test]
    fn the_version_before_comes_back_whole() {
        let folder = TestFolder::new("setup-before");
        let (program, kept) = (folder.0.join("program"), folder.0.join("kept"));
        fs::create_dir_all(program.join("extensions/clock")).unwrap();
        fs::write(program.join("longtake.exe"), "old").unwrap();
        fs::write(program.join("extensions/clock/index.html"), "old").unwrap();
        fs::write(program.join("Film.mkv"), "film").unwrap();
        let mut shelter = Shelter::take_into(kept.clone(), &program).unwrap();
        // A test does not write into the registry of whoever works on this PC.
        shelter.entry.clear();
        fs::write(program.join("longtake.exe"), "new and longer").unwrap();
        fs::write(program.join("extensions/clock/added.js"), "new").unwrap();
        shelter.put_back().unwrap();
        assert_eq!(fs::read_to_string(program.join("longtake.exe")).unwrap(), "old");
        assert!(!program.join("extensions/clock/added.js").exists());
        assert!(program.join("extensions/clock/index.html").is_file());
        assert!(program.join("Film.mkv").is_file());
        drop(shelter);
        assert!(!kept.exists());
    }
}
