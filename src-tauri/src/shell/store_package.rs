//! The copy from the Microsoft Store is a package, and Windows keeps what a package writes to the
//! usual folders where only the package sees it. mpv stands outside and has to read effects and
//! scripts, so this copy keeps its files in the folder that belongs to the package by its name.

use std::path::{Path, PathBuf};

use windows::core::PWSTR;
use windows::Win32::Foundation::ERROR_SUCCESS;
use windows::Win32::Storage::Packaging::Appx::{
    GetCurrentPackageFamilyName, PACKAGE_FAMILY_NAME_MAX_LENGTH,
};

/// As in `src-tauri/store/AppxManifest.xml`.
const APPLICATION: &str = "Longtake";

/// The name by which Windows knows the program of the package.
pub fn application() -> Option<String> {
    family_name().map(|family| format!("{family}!{APPLICATION}"))
}

/// Nothing for a copy that was installed in the usual way.
pub fn data_folder() -> Option<PathBuf> {
    let local = PathBuf::from(std::env::var_os("LOCALAPPDATA")?);
    Some(folder_of(&local, &family_name()?))
}

fn folder_of(local: &Path, family: &str) -> PathBuf {
    local.join("Packages").join(family).join("LocalState")
}

fn family_name() -> Option<String> {
    // One more for the zero at the end.
    let mut name = [0u16; PACKAGE_FAMILY_NAME_MAX_LENGTH as usize + 1];
    let mut length = name.len() as u32;
    // SAFETY: the place holds as many characters as its length says.
    let answer =
        unsafe { GetCurrentPackageFamilyName(&mut length, Some(PWSTR(name.as_mut_ptr()))) };
    let end = (length as usize).saturating_sub(1).min(name.len());
    (answer == ERROR_SUCCESS).then(|| String::from_utf16_lossy(&name[..end]))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_usual_copy_has_no_folder_of_a_package() {
        assert_eq!((data_folder(), application()), (None, None));
    }

    #[test]
    fn a_package_keeps_its_files_under_its_own_name() {
        let folder = folder_of(Path::new(r"C:\Local"), "Longtake_123");
        assert_eq!(folder, Path::new(r"C:\Local\Packages\Longtake_123\LocalState"));
    }
}
