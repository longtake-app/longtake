//! What a start of the program asks for: files, and options meant for mpv itself.
//!
//! The command line is mpv's own, so another program that starts mpv can start this one instead.

use std::path::PathBuf;

const OPTION_MARK: &str = "--";

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Opening {
    pub options: Vec<String>,
    pub files: Vec<String>,
}

impl Opening {
    /// `folder` is where the program was started: a bare file name is meant to be there.
    pub fn read(arguments: impl IntoIterator<Item = String>, folder: &str) -> Self {
        let mut opening = Self::default();
        let mut only_files = false;
        for argument in arguments {
            if argument == OPTION_MARK {
                only_files = true;
            } else if !only_files && argument.starts_with(OPTION_MARK) {
                opening.options.push(argument);
            } else {
                opening.files.push(whole_path(argument, folder));
            }
        }
        opening
    }
}

fn whole_path(file: String, folder: &str) -> String {
    let is_address = file.contains("://");
    if is_address || PathBuf::from(&file).is_absolute() {
        return file;
    }
    PathBuf::from(folder).join(file).to_string_lossy().into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A folder, a film elsewhere, and the sign between folders, as this system writes them.
    #[cfg(windows)]
    const PLACES: (&str, &str, &str) = ("D:\\Films", "E:\\one.mkv", "\\");
    #[cfg(target_os = "macos")]
    const PLACES: (&str, &str, &str) = ("/Films", "/Volumes/one.mkv", "/");

    fn beside(file: &str) -> String {
        let (folder, _, sign) = PLACES;
        format!("{folder}{sign}{file}")
    }

    fn read(arguments: &[&str]) -> Opening {
        Opening::read(arguments.iter().map(|each| each.to_string()), PLACES.0)
    }

    #[test]
    fn options_go_to_the_engine_and_the_rest_are_files() {
        let opening = read(&["--sid=auto", PLACES.1, "two.mkv"]);
        assert_eq!(opening.options, ["--sid=auto"]);
        assert_eq!(opening.files, [PLACES.1.to_string(), beside("two.mkv")]);
    }

    #[test]
    fn a_file_may_begin_like_an_option_after_the_mark() {
        assert_eq!(read(&["--", "--odd.mkv"]).files, [beside("--odd.mkv")]);
    }

    #[test]
    fn an_address_is_left_alone() {
        assert_eq!(read(&["https://example.com/a"]).files, ["https://example.com/a"]);
    }
}
