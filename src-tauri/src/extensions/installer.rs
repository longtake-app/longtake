//! Puts an extension in and takes it out. It comes as a folder or as one packed file (a zip).

use std::fs;
use std::path::{Path, PathBuf};

use zip::ZipArchive;

use super::manifest::{Manifest, FILE_NAME};

/// A panel or a script is small; more than this is a mistake or an attack.
const LARGEST_BYTES: u64 = 50 * 1024 * 1024;
const MOST_FILES: usize = 2000;
const ARRIVING: &str = ".arriving";

/// What would be put in, for the person to look at before anything is.
pub fn inspect(source: &Path, working_folder: &Path) -> Result<Manifest, String> {
    let unpacked = Unpacked::open(source, working_folder)?;
    Manifest::read(&unpacked.folder)
}

pub fn install(source: &Path, installed: &Path) -> Result<Manifest, String> {
    fs::create_dir_all(installed).map_err(|problem| problem.to_string())?;
    let unpacked = Unpacked::open(source, installed)?;
    let manifest = Manifest::read(&unpacked.folder)?;
    let target = installed.join(&manifest.identifier);
    let arriving = installed.join(format!("{ARRIVING}-{}", manifest.identifier));
    let _ = fs::remove_dir_all(&arriving);
    let placed = copy_folder(&unpacked.folder, &arriving, &mut Allowance::default())
        .and_then(|()| replace(&arriving, &target));
    if placed.is_err() {
        let _ = fs::remove_dir_all(&arriving);
    }
    placed.map(|()| manifest)
}

/// `identifier` was checked to be a plain name, so it cannot lead out of the folder.
pub fn remove(identifier: &str, installed: &Path) -> Result<(), String> {
    if !super::manifest::is_identifier(identifier) {
        return Err(format!("\"{identifier}\" is not an extension"));
    }
    let folder = installed.join(identifier);
    if !folder.join(FILE_NAME).is_file() {
        return Err(format!("\"{identifier}\" is not there"));
    }
    fs::remove_dir_all(folder).map_err(|problem| problem.to_string())
}

fn replace(arriving: &Path, target: &Path) -> Result<(), String> {
    if target.exists() {
        fs::remove_dir_all(target).map_err(|problem| problem.to_string())?;
    }
    fs::rename(arriving, target).map_err(|problem| problem.to_string())
}

/// The folder with the manifest. One that was unpacked for this is gone again afterwards.
struct Unpacked {
    folder: PathBuf,
    _temporary: Option<Temporary>,
}

struct Temporary(PathBuf);

impl Unpacked {
    fn open(source: &Path, working_folder: &Path) -> Result<Self, String> {
        if source.is_dir() {
            return Ok(Self { folder: source.to_path_buf(), _temporary: None });
        }
        let place = working_folder.join(format!("{ARRIVING}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&place);
        let temporary = Temporary(place);
        unpack(source, &temporary.0)?;
        let missing = || format!("there is no {FILE_NAME} in it");
        let folder = manifest_folder(&temporary.0).ok_or_else(missing)?;
        Ok(Self { folder, _temporary: Some(temporary) })
    }
}

impl Drop for Temporary {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

/// Packed by hand, everything often lies in one folder more.
pub fn manifest_folder(folder: &Path) -> Option<PathBuf> {
    let inner = fs::read_dir(folder).into_iter().flatten().flatten().map(|entry| entry.path());
    std::iter::once(folder.to_path_buf()).chain(inner).find(|each| each.join(FILE_NAME).is_file())
}

pub fn unpack(source: &Path, target: &Path) -> Result<(), String> {
    let file = fs::File::open(source).map_err(|problem| problem.to_string())?;
    let mut archive = ZipArchive::new(file).map_err(|problem| problem.to_string())?;
    let mut allowance = Allowance::default();
    for position in 0..archive.len() {
        let mut entry = archive.by_index(position).map_err(|problem| problem.to_string())?;
        // None for a name that leads out of the folder.
        let Some(name) = entry.enclosed_name() else {
            return Err("it holds a file that would land elsewhere".to_string());
        };
        let place = target.join(name);
        if entry.is_dir() {
            fs::create_dir_all(&place).map_err(|problem| problem.to_string())?;
            continue;
        }
        allowance.take(entry.size())?;
        if let Some(folder) = place.parent() {
            fs::create_dir_all(folder).map_err(|problem| problem.to_string())?;
        }
        let mut written = fs::File::create(&place).map_err(|problem| problem.to_string())?;
        // What a packed file says of its size need not be true.
        let mut limited = std::io::Read::take(&mut entry, LARGEST_BYTES);
        std::io::copy(&mut limited, &mut written).map_err(|problem| problem.to_string())?;
    }
    Ok(())
}

pub fn copy_folder(source: &Path, target: &Path, allowance: &mut Allowance) -> Result<(), String> {
    fs::create_dir_all(target).map_err(|problem| problem.to_string())?;
    for entry in fs::read_dir(source).map_err(|problem| problem.to_string())? {
        let entry = entry.map_err(|problem| problem.to_string())?;
        let place = target.join(entry.file_name());
        let kind = entry.file_type().map_err(|problem| problem.to_string())?;
        if kind.is_dir() {
            copy_folder(&entry.path(), &place, allowance)?;
        } else if kind.is_file() {
            allowance.take(entry.metadata().map_or(0, |facts| facts.len()))?;
            fs::copy(entry.path(), place).map_err(|problem| problem.to_string())?;
        }
    }
    Ok(())
}

#[derive(Default)]
pub struct Allowance {
    files: usize,
    bytes: u64,
}

impl Allowance {
    fn take(&mut self, bytes: u64) -> Result<(), String> {
        self.files += 1;
        self.bytes = self.bytes.saturating_add(bytes);
        if self.files > MOST_FILES || self.bytes > LARGEST_BYTES {
            return Err("it is too large for an extension".to_string());
        }
        Ok(())
    }
}

#[cfg(test)]
#[path = "installer_tests.rs"]
mod tests;
