//! Subtitles that an extension found. mpv opens files only, so the words are written into one.

use std::path::{Path, PathBuf};

use tauri::State;

use crate::configuration::shipped;
use crate::shell::places::ProgramPlaces;

const FOLDER: &str = "found-subtitles";
const LARGEST_BYTES: usize = 5 * 1024 * 1024;
const KEPT_FILES: usize = 40;

#[tauri::command]
pub fn subtitles_keep(
    places: State<'_, ProgramPlaces>,
    content: String,
    kind: String,
) -> Result<PathBuf, String> {
    keep(&places.data.join(FOLDER), &content, &kind)
}

/// The name is ours: nothing of what an extension sends becomes a part of a path.
fn keep(folder: &Path, content: &str, kind: &str) -> Result<PathBuf, String> {
    if content.trim().is_empty() {
        return Err("the extension gave no subtitles".to_string());
    }
    if content.len() > LARGEST_BYTES {
        return Err("these subtitles are too large".to_string());
    }
    let known = shipped().files.subtitles.iter().find(|known| *known == kind);
    let kind = known.ok_or_else(|| format!("\"{kind}\" is not a kind of subtitles"))?;
    std::fs::create_dir_all(folder).map_err(|problem| problem.to_string())?;
    let number = clear_old(folder) + 1;
    let file = folder.join(format!("found-{number:06}.{kind}"));
    std::fs::write(&file, content).map_err(|problem| problem.to_string())?;
    Ok(file)
}

/// Keeps the latest ones, and gives back the highest number there is.
fn clear_old(folder: &Path) -> u32 {
    let entries = std::fs::read_dir(folder).into_iter().flatten().flatten();
    let mut files: Vec<_> = entries.map(|entry| entry.path()).collect();
    files.sort();
    let stem = files.last().and_then(|file| file.file_stem()?.to_str());
    let highest = stem.and_then(|stem| stem.strip_prefix("found-")?.parse().ok()).unwrap_or(0);
    for old in files.iter().rev().skip(KEPT_FILES) {
        let _ = std::fs::remove_file(old);
    }
    highest
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;

    #[test]
    fn each_gets_a_file_of_its_own_and_a_known_ending() {
        let folder = TestFolder::new("subtitles");
        let one = keep(&folder.0, "1\n00:00:01,000 --> 00:00:02,000\nHello", "srt").unwrap();
        let other = keep(&folder.0, "again", "ass").unwrap();
        assert_ne!(one, other);
        assert_eq!(one.parent(), Some(folder.0.as_path()));
        for kind in ["exe", "../srt", "lua", ""] {
            assert!(keep(&folder.0, "words", kind).is_err(), "{kind}");
        }
        assert!(keep(&folder.0, " ", "srt").is_err());
    }
}
