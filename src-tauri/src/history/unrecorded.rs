//! The folders of which nothing is written down.

use std::path::Path;

/// As Windows compares ways: either stroke, and small letters as large ones.
fn plain(way: &str) -> String {
    let way = way.replace('/', "\\").to_lowercase();
    way.strip_prefix(r"\\?\").unwrap_or(&way).trim_end_matches('\\').to_string()
}

/// By the names alone, so that no disk has to wake up for it.
pub fn lies_in(film: &str, folder: &str) -> bool {
    let folder = plain(folder);
    !folder.is_empty()
        && plain(film).strip_prefix(&folder).is_some_and(|rest| rest.starts_with('\\'))
}

/// Also when the film was reached by another way: a link, or the letter of a network drive.
pub fn is_reached_in(film: &str, folder: &str) -> bool {
    let real = |way: &str| std::fs::canonicalize(Path::new(way)).ok()?.to_str().map(str::to_string);
    lies_in(film, folder)
        || real(film).zip(real(folder)).is_some_and(|(film, folder)| lies_in(&film, &folder))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;

    #[test]
    fn everything_below_a_folder_lies_in_it() {
        for film in [r"D:\Own\a.mkv", r"d:\own\Deep\b.mkv", "D:/Own/c.mkv", r"\\?\D:\Own\d.mkv"] {
            assert!(lies_in(film, r"D:\Own") && lies_in(film, r"D:\Own\"), "{film}");
        }
        assert!(lies_in(r"E:\a.mkv", r"E:\"), "a whole drive");
    }

    #[test]
    fn a_folder_that_only_begins_alike_is_another_one() {
        for film in [r"D:\Owner\a.mkv", r"D:\Own.mkv", r"D:\Own", r"E:\Own\a.mkv"] {
            assert!(!lies_in(film, r"D:\Own"), "{film}");
        }
        assert!(!lies_in(r"D:\a.mkv", ""));
    }

    #[test]
    fn another_way_to_the_same_folder_counts() {
        let folder = TestFolder::new("unrecorded");
        let film = folder.0.join("film.mkv");
        std::fs::write(&film, "").unwrap();
        let round = folder.0.join("..").join(folder.0.file_name().unwrap());
        let (film, round) = (film.to_str().unwrap(), round.to_str().unwrap());
        assert!(!lies_in(film, round) && is_reached_in(film, round));
    }
}
