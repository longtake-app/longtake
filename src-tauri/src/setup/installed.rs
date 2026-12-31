//! The copy that is on this PC already, as Windows knows it.

use std::fs::OpenOptions;
use std::path::{Path, PathBuf};

use semver::Version;
use serde::Serialize;
use windows_registry::CURRENT_USER;

use super::configuration::shipped;

/// Windows does not let anybody write into a program that runs.
const SHARING_VIOLATION: i32 = 32;

#[derive(Clone, Debug)]
pub struct Installed {
    pub version: Version,
    pub folder: PathBuf,
}

/// How the version there compares with the one that is to be put in.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Standing {
    Fresh,
    Older,
    Same,
    Newer,
}

impl Installed {
    pub fn find() -> Option<Self> {
        let entry = CURRENT_USER.open(&shipped().registry.entry).ok()?;
        let version = Version::parse(&entry.get_string("DisplayVersion").ok()?).ok()?;
        let folder = entry.get_string("InstallLocation").ok()?;
        let folder = PathBuf::from(folder.trim_matches('"'));
        // An entry without its program is what a broken removal left.
        folder.join(&shipped().program).is_file().then_some(Self { version, folder })
    }
}

pub fn standing(installed: Option<&Installed>, ours: &Version) -> Standing {
    match installed.map(|copy| copy.version.cmp(ours)) {
        None => Standing::Fresh,
        Some(std::cmp::Ordering::Less) => Standing::Older,
        Some(std::cmp::Ordering::Equal) => Standing::Same,
        Some(std::cmp::Ordering::Greater) => Standing::Newer,
    }
}

pub fn is_running(folder: &Path) -> bool {
    let program = folder.join(&shipped().program);
    let opened = OpenOptions::new().write(true).open(program);
    opened.is_err_and(|problem| problem.raw_os_error() == Some(SHARING_VIOLATION))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;

    #[test]
    fn versions_are_compared_as_numbers() {
        let ours = Version::new(0, 10, 0);
        let copy = |version| Installed { version, folder: PathBuf::new() };
        assert_eq!(standing(None, &ours), Standing::Fresh);
        assert_eq!(standing(Some(&copy(Version::new(0, 9, 9))), &ours), Standing::Older);
        assert_eq!(standing(Some(&copy(ours.clone())), &ours), Standing::Same);
        assert_eq!(standing(Some(&copy(Version::new(1, 0, 0))), &ours), Standing::Newer);
    }

    #[test]
    fn a_program_that_rests_can_be_replaced() {
        let folder = TestFolder::new("setup-running");
        assert!(!is_running(&folder.0), "nothing is there");
        std::fs::write(folder.0.join(&shipped().program), "program").unwrap();
        assert!(!is_running(&folder.0));
    }
}
