//! Files of the program's own: read whole, and written so that a crash never leaves half of one.

use std::fs;
use std::io::{self, Write};
use std::path::Path;
use std::time::Duration;

use serde::de::DeserializeOwned;
use serde::Serialize;

const ARRIVING: &str = "arriving";

/// None when the file is not there or cannot be understood: the person starts anew then, and
/// what could not be read is kept beside it.
pub fn read<Content: DeserializeOwned>(file: &Path) -> Option<Content> {
    let text = fs::read_to_string(file).ok()?;
    match serde_json::from_str(&text) {
        Ok(content) => Some(content),
        Err(problem) => {
            eprintln!("{} cannot be understood: {problem}", file.display());
            let _ = fs::copy(file, file.with_extension("unreadable.json"));
            None
        }
    }
}

pub fn write<Content: Serialize>(file: &Path, content: &Content) -> io::Result<()> {
    if let Some(folder) = file.parent() {
        fs::create_dir_all(folder)?;
    }
    let arriving = file.with_extension(ARRIVING);
    let mut opened = fs::File::create(&arriving)?;
    opened.write_all(serde_json::to_string_pretty(content)?.as_bytes())?;
    opened.sync_all()?;
    fs::rename(arriving, file)
}

/// How long ago it was written.
pub fn age(file: &Path) -> Option<Duration> {
    fs::metadata(file).ok()?.modified().ok()?.elapsed().ok()
}

#[cfg(test)]
pub mod test_folder {
    use std::path::PathBuf;

    /// Gone again when it is dropped.
    pub struct TestFolder(pub PathBuf);

    impl TestFolder {
        pub fn new(name: &str) -> Self {
            let folder =
                std::env::temp_dir().join(format!("longtake-{name}-{}", std::process::id()));
            let _ = std::fs::remove_dir_all(&folder);
            std::fs::create_dir_all(&folder).unwrap();
            Self(folder)
        }
    }

    impl Drop for TestFolder {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::test_folder::TestFolder;
    use super::*;
    use serde_json::{json, Value};

    #[test]
    fn what_is_written_is_read_again() {
        let folder = TestFolder::new("storage");
        let file = folder.0.join("deep/settings.json");
        write(&file, &json!({ "volume": 60 })).unwrap();
        assert_eq!(read::<Value>(&file), Some(json!({ "volume": 60 })));
    }

    #[test]
    fn a_broken_file_is_kept_aside() {
        let folder = TestFolder::new("broken");
        let file = folder.0.join("settings.json");
        fs::write(&file, "{ half").unwrap();
        assert_eq!(read::<Value>(&file), None);
        assert!(folder.0.join("settings.unreadable.json").exists());
    }
}
