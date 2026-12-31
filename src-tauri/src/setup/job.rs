//! What the installer or the uninstaller asked the window to do.

use std::path::PathBuf;

const FLAG: &str = "--setup";
const INSTALL: &str = "install";
const UNINSTALL: &str = "uninstall";

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Job {
    Install { installer: PathBuf, folder: PathBuf },
    Uninstall { uninstaller: PathBuf },
}

impl Job {
    /// None for every usual start, whose first word is a film or something for mpv.
    pub fn read(words: impl Iterator<Item = String>) -> Option<Self> {
        let words: Vec<String> = words.collect();
        let words: Vec<&str> = words.iter().map(String::as_str).collect();
        match words.as_slice() {
            [FLAG, INSTALL, installer, folder] => {
                Some(Self::Install { installer: installer.into(), folder: folder.into() })
            }
            [FLAG, UNINSTALL, uninstaller] => {
                Some(Self::Uninstall { uninstaller: uninstaller.into() })
            }
            _ => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn read(words: &[&str]) -> Option<Job> {
        Job::read(words.iter().map(|word| word.to_string()))
    }

    #[test]
    fn the_installer_says_where_it_is_and_where_to_go() {
        let job = read(&["--setup", "install", r"D:\Get\setup.exe", r"C:\Apps\Longtake"]);
        let expected = Job::Install {
            installer: r"D:\Get\setup.exe".into(),
            folder: r"C:\Apps\Longtake".into(),
        };
        assert_eq!(job, Some(expected));
        let job = read(&["--setup", "uninstall", r"C:\Apps\Longtake\uninstall.exe"]);
        assert!(matches!(job, Some(Job::Uninstall { .. })));
    }

    #[test]
    fn a_film_opens_the_player() {
        assert_eq!(read(&[]), None);
        assert_eq!(read(&[r"D:\Films\--setup.mkv"]), None);
        assert_eq!(read(&["--setup"]), None);
    }
}
