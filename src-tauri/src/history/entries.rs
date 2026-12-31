//! The list itself: the newest first, each film once, and never longer than it should be.

use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    /// Names its picture.
    pub identifier: String,
    pub film: String,
    pub title: String,
    pub position: f64,
    pub duration: f64,
    pub is_watched: bool,
    /// Seconds since 1970.
    pub opened_at: u64,
}

/// The same for the same film on every start, which the hash of the standard library is not.
pub fn identifier_of(film: &str) -> String {
    const OFFSET: u64 = 0xcbf2_9ce4_8422_2325;
    const PRIME: u64 = 0x0100_0000_01b3;
    let mix = |hash: u64, byte: &u8| (hash ^ u64::from(*byte)).wrapping_mul(PRIME);
    let hash = film.to_lowercase().as_bytes().iter().fold(OFFSET, mix);
    format!("{hash:016x}")
}

/// Returns the entries that fell out at the end.
pub fn put_first(entries: &mut Vec<Entry>, entry: Entry, most: usize) -> Vec<Entry> {
    entries.retain(|held| held.identifier != entry.identifier);
    entries.insert(0, entry);
    entries.split_off(entries.len().min(most))
}

#[cfg(test)]
pub mod tests {
    use super::*;

    pub fn entry(film: &str) -> Entry {
        Entry {
            identifier: identifier_of(film),
            film: film.to_string(),
            title: film.to_string(),
            position: 60.0,
            duration: 1440.0,
            is_watched: false,
            opened_at: 0,
        }
    }

    #[test]
    fn a_film_opened_again_moves_to_the_front() {
        let mut entries = vec![entry("a"), entry("b")];
        assert!(put_first(&mut entries, entry("b"), 5).is_empty());
        let films: Vec<_> = entries.iter().map(|each| each.film.as_str()).collect();
        assert_eq!(films, ["b", "a"]);
    }

    #[test]
    fn the_oldest_falls_out() {
        let mut entries = vec![entry("a"), entry("b")];
        assert_eq!(put_first(&mut entries, entry("c"), 2), [entry("b")]);
        assert_eq!(entries.len(), 2);
    }

    #[test]
    fn windows_does_not_tell_large_letters_from_small_ones() {
        assert_eq!(identifier_of("D:\\Film.mkv"), identifier_of("d:\\film.MKV"));
        assert_ne!(identifier_of("a"), identifier_of("b"));
    }
}
