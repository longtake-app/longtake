//! What mpv would get on its command line, for mpv as a library, which has none.
//!
//! The library reads the person's mpv.conf after everything it is given, so that their file would
//! win over what this window cannot do without. What mpv calls "pseudo-gui" comes after their
//! file, so our options stand there.

use std::path::{Path, PathBuf};

use super::library::{Handle, Library};
use crate::engine::configuration::shipped;
use crate::engine::locate;

const MARK: &str = "--";
/// The library is more silent than the program, which is changed back first. The person's own
/// mpv.conf has the last word on these.
const AS_THE_PROGRAM: &str = "config=yes\ninput-default-bindings=yes\nytdl=yes\n\
    player-operation-mode=pseudo-gui\n";
const LAST: &str = "[pseudo-gui]\n";
const PICTURE: (&str, &str) = ("vo", "libmpv");

pub struct Choices<'a> {
    options: Vec<(&'a str, Option<&'a str>)>,
    pub files: &'a [String],
}

impl<'a> Choices<'a> {
    pub fn read(arguments: &'a [String]) -> Self {
        let end = arguments.iter().position(|each| each == MARK);
        let (options, files) = match end {
            Some(end) => (&arguments[..end], &arguments[end + 1..]),
            None => (arguments, Default::default()),
        };
        let options = options.iter().filter_map(|each| each.strip_prefix(MARK));
        let parts = options.map(|option| match option.split_once('=') {
            Some((name, value)) => (name, Some(value)),
            None => (option, None),
        });
        Self { options: parts.collect(), files }
    }

    /// In a file, because only there mpv knows every way to write an option.
    pub fn give(&self, library: &Library, handle: Handle) -> Result<(), String> {
        let name = format!("longtake-{}-{handle:?}.conf", std::process::id());
        let file = std::env::temp_dir().join(name);
        let reader = locate::website_reader(shipped());
        std::fs::write(&file, self.text(reader.as_deref()))
            .map_err(|problem| problem.to_string())?;
        let given = library.load(handle, &file);
        let _ = std::fs::remove_file::<PathBuf>(file);
        given
    }

    /// The Finder gives a program hardly any PATH, so mpv is told where yt-dlp is.
    fn text(&self, website_reader: Option<&Path>) -> String {
        let mut text = AS_THE_PROGRAM.to_string();
        if let Some(reader) = website_reader {
            let place = format!("ytdl_hook-ytdl_path={}", reader.display());
            text += &line("script-opts-append", Some(&place));
        }
        text += LAST;
        text.extend(self.options.iter().map(|(name, value)| line(name, *value)));
        text + &line(PICTURE.0, Some(PICTURE.1))
    }
}

/// The length before the value lets everything stand in it.
fn line(name: &str, value: Option<&str>) -> String {
    match value {
        Some(value) => format!("{name}=%{}%{value}\n", value.len()),
        None => format!("{name}\n"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn arguments(words: &[&str]) -> Vec<String> {
        words.iter().map(|word| word.to_string()).collect()
    }

    #[test]
    fn options_and_files_are_told_apart() {
        let given = arguments(&["--osc=no", "--fullscreen", "--", "/Films/--odd = one.mkv"]);
        let choices = Choices::read(&given);
        assert_eq!(choices.options, [("osc", Some("no")), ("fullscreen", None)]);
        assert_eq!(choices.files, ["/Films/--odd = one.mkv"]);
        assert!(Choices::read(&given[..2]).files.is_empty());
    }

    #[test]
    fn ours_come_after_what_a_person_may_change() {
        let given = arguments(&["--force-media-title=\u{0e44}\u{0e17}\u{0e22} # 1", "--vo=gpu"]);
        let text = Choices::read(&given).text(Some(Path::new("/opt/homebrew/bin/yt-dlp")));
        let (first, last) = text.split_once(LAST).unwrap();
        assert!(first.contains("=%45%ytdl_hook-ytdl_path=/opt/homebrew/bin/yt-dlp\n"), "{first}");
        assert!(last.starts_with("force-media-title=%13%\u{0e44}\u{0e17}\u{0e22} # 1\n"), "{last}");
        assert!(last.ends_with("vo=%3%gpu\nvo=%6%libmpv\n"), "{last}");
    }
}
