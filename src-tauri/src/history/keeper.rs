//! Listens to what the engine tells and writes down how far each film got.

use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use serde_json::Value;

use super::entries::{identifier_of, put_first, Entry};
use crate::configuration::shipped;
use crate::engine::news::News;
use crate::storage;

const FILE_NAME: &str = "history.json";
const PICTURE_FOLDER: &str = "history-pictures";
const FILE_LOADED: &str = "file-loaded";

#[derive(Debug, Default)]
struct Current {
    film: String,
    title: String,
    position: f64,
    duration: f64,
    is_paused: bool,
    saved_at: Option<Instant>,
}

impl Current {
    fn share(&self) -> f64 {
        if self.duration > 0.0 {
            self.position / self.duration
        } else {
            0.0
        }
    }

    fn is_worth_keeping(&self) -> bool {
        let is_file = !self.film.is_empty() && !self.film.contains("://");
        is_file && self.position >= shipped().history.shortest_seconds
    }
}

pub struct History {
    folder: PathBuf,
    entries: Mutex<Vec<Entry>>,
    current: Mutex<Current>,
}

impl History {
    pub fn open(folder: &Path) -> Self {
        let entries = storage::read(&folder.join(FILE_NAME)).unwrap_or_default();
        Self { folder: folder.into(), entries: Mutex::new(entries), current: Mutex::default() }
    }

    pub fn list(&self) -> Vec<Entry> {
        self.entries.lock().unwrap().clone()
    }

    pub fn picture(&self, identifier: &str) -> Option<Vec<u8>> {
        let is_known =
            self.entries.lock().unwrap().iter().any(|each| each.identifier == identifier);
        is_known.then(|| std::fs::read(self.picture_file(identifier)).ok()).flatten()
    }

    pub fn picture_of(&self, film: &str) -> Option<Vec<u8>> {
        self.picture(&identifier_of(film))
    }

    pub fn keep_picture(&self, film: &str, picture: &[u8]) {
        let file = self.picture_file(&identifier_of(film));
        let written = std::fs::create_dir_all(self.folder.join(PICTURE_FOLDER))
            .and_then(|()| std::fs::write(file, picture));
        if let Err(problem) = written {
            eprintln!("the picture could not be kept: {problem}");
        }
    }

    pub fn forget(&self, identifier: Option<&str>) {
        let mut entries = self.entries.lock().unwrap();
        let is_meant = |entry: &Entry| identifier.is_none_or(|name| name == entry.identifier);
        let (gone, kept) = entries.drain(..).partition(is_meant);
        *entries = kept;
        self.write(&entries, gone);
    }

    /// True once the film that plays has been seen to its end, or nearly.
    pub fn is_watched(&self) -> bool {
        self.current.lock().unwrap().share() >= shipped().history.watched_share
    }

    /// Tells of the film and the second when it is a good moment to take a picture of it: when
    /// it is written down for the first time, and when it is paused.
    pub fn hear(&self, news: &News) -> Option<(String, f64)> {
        let is_new_film = news.events.iter().any(|event| event["event"] == FILE_LOADED);
        if is_new_film {
            self.current.lock().unwrap().saved_at = None;
        }
        let was_paused = self.current.lock().unwrap().is_paused;
        self.learn(news);
        let (is_due, is_first, is_pause) = {
            let current = self.current.lock().unwrap();
            let is_due = current.saved_at.is_none_or(|at| at.elapsed() >= interval());
            (is_due, current.saved_at.is_none(), current.is_paused && !was_paused)
        };
        if !is_due && !is_pause {
            return None;
        }
        self.save().filter(|_| is_first || is_pause)
    }

    pub fn save(&self) -> Option<(String, f64)> {
        let mut current = self.current.lock().unwrap();
        if !current.is_worth_keeping() {
            return None;
        }
        current.saved_at = Some(Instant::now());
        let entry = Entry {
            identifier: identifier_of(&current.film),
            film: current.film.clone(),
            title: current.title.clone(),
            position: current.position,
            duration: current.duration,
            is_watched: current.share() >= shipped().history.watched_share,
            opened_at: seconds_now(),
        };
        let mut entries = self.entries.lock().unwrap();
        let gone = put_first(&mut entries, entry, shipped().history.entries);
        self.write(&entries, gone);
        Some((current.film.clone(), current.position))
    }

    fn learn(&self, news: &News) {
        let mut current = self.current.lock().unwrap();
        // Before all the rest, which is of this film, in whatever order mpv tells it.
        match news.properties.get("path") {
            Some(Value::String(film)) if *film != current.film => {
                *current = Current { film: film.clone(), ..Current::default() };
            }
            Some(Value::Null) => *current = Current::default(),
            _ => (),
        }
        for (name, value) in &news.properties {
            match (name.as_str(), value) {
                ("media-title", Value::String(title)) => current.title.clone_from(title),
                ("time-pos", _) => current.position = value.as_f64().unwrap_or(current.position),
                // mpv has none any more while it ends, and that is when the film is written down.
                ("duration", _) => current.duration = value.as_f64().unwrap_or(current.duration),
                ("pause", _) => current.is_paused = value.as_bool().unwrap_or_default(),
                _ => (),
            }
        }
    }

    fn write(&self, entries: &[Entry], gone: Vec<Entry>) {
        for entry in gone {
            let _ = std::fs::remove_file(self.picture_file(&entry.identifier));
        }
        if let Err(problem) = storage::write(&self.folder.join(FILE_NAME), &entries) {
            eprintln!("the history could not be written: {problem}");
        }
    }

    fn picture_file(&self, identifier: &str) -> PathBuf {
        self.folder.join(PICTURE_FOLDER).join(format!("{identifier}.jpg"))
    }
}

fn interval() -> std::time::Duration {
    shipped().history.save_interval()
}

fn seconds_now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |since| since.as_secs())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;
    use serde_json::json;

    fn news(properties: Value) -> News {
        let properties = properties.as_object().unwrap().clone();
        News { properties, events: Vec::new() }
    }

    fn film_at(position: f64) -> News {
        news(json!({
            "path": "D:\\film.mkv",
            "media-title": "Film",
            "duration": 1000.0,
            "time-pos": position,
            "pause": false
        }))
    }

    #[test]
    fn the_length_is_known_also_when_mpv_tells_it_before_the_film() {
        let folder = TestFolder::new("history-order");
        let history = History::open(&folder.0);
        let told = [("duration", json!(1000.0)), ("time-pos", json!(600.0))];
        let film = [("path", json!("D:\\film.mkv"))];
        let properties = told.into_iter().chain(film).map(|(name, value)| (name.into(), value));
        history.hear(&News { properties: properties.collect(), events: Vec::new() });
        assert_eq!(history.list()[0].duration, 1000.0);
    }

    #[test]
    fn the_length_is_still_known_when_mpv_ends() {
        let folder = TestFolder::new("history-ending");
        let history = History::open(&folder.0);
        history.hear(&film_at(600.0));
        history.hear(&news(json!({ "duration": null, "time-pos": null })));
        history.save();
        assert_eq!(history.list()[0].duration, 1000.0);
        assert_eq!(history.list()[0].position, 600.0);
    }

    #[test]
    fn a_film_is_kept_once_it_was_watched_for_a_while() {
        let folder = TestFolder::new("history");
        let history = History::open(&folder.0);
        assert_eq!(history.hear(&film_at(5.0)), None);
        assert!(history.list().is_empty());
        assert_eq!(history.hear(&film_at(40.0)), Some(("D:\\film.mkv".to_string(), 40.0)));
        assert_eq!(history.hear(&film_at(41.0)), None, "not with every second");
        assert_eq!(History::open(&folder.0).list()[0].title, "Film");
    }

    #[test]
    fn a_pause_is_a_moment_for_a_picture() {
        let folder = TestFolder::new("history-pause");
        let history = History::open(&folder.0);
        history.hear(&film_at(40.0));
        let paused = history.hear(&news(json!({ "pause": true, "time-pos": 55.0 })));
        assert_eq!(paused, Some(("D:\\film.mkv".to_string(), 55.0)));
    }

    #[test]
    fn the_end_of_a_film_counts_as_watched() {
        let folder = TestFolder::new("history-end");
        let history = History::open(&folder.0);
        history.hear(&film_at(960.0));
        assert!(history.is_watched());
        assert!(history.list()[0].is_watched);
        history.hear(&news(json!({ "path": "D:\\next.mkv" })));
        assert!(!history.is_watched());
    }

    #[test]
    fn a_forgotten_film_takes_its_picture_with_it() {
        let folder = TestFolder::new("history-forget");
        let history = History::open(&folder.0);
        history.hear(&film_at(40.0));
        history.keep_picture("D:\\film.mkv", b"picture");
        let identifier = history.list()[0].identifier.clone();
        assert!(history.picture(&identifier).is_some());
        history.forget(Some(&identifier));
        assert!(history.list().is_empty() && !history.picture_file(&identifier).exists());
    }
}
