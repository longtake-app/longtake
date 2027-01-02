//! Listens to what the engine tells and writes down how far each film got.

use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use serde_json::Value;

use super::entries::{identifier_of, put_first, Entry};
use super::unrecorded::{is_reached_in, lies_in};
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
    unrecorded: Mutex<Vec<String>>,
}

impl History {
    /// What lies in a folder that is not recorded any more goes for good here, and not before, so
    /// that a folder chosen by mistake can be taken back until the program ends.
    pub fn open(folder: &Path, unrecorded: Vec<String>) -> Self {
        let entries = storage::read(&folder.join(FILE_NAME)).unwrap_or_default();
        let history = Self {
            folder: folder.into(),
            entries: Mutex::new(entries),
            current: Mutex::default(),
            unrecorded: Mutex::new(unrecorded),
        };
        let held = history.entries.lock().unwrap().len();
        if history.list().len() < held {
            history.forget_if(|entry| history.is_hidden(entry));
        }
        history
    }

    pub fn leave_out(&self, folders: Vec<String>) {
        *self.unrecorded.lock().unwrap() = folders;
    }

    pub fn list(&self) -> Vec<Entry> {
        let entries = self.entries.lock().unwrap();
        entries.iter().filter(|entry| !self.is_hidden(entry)).cloned().collect()
    }

    fn is_hidden(&self, entry: &Entry) -> bool {
        let folders = self.unrecorded.lock().unwrap();
        folders.iter().any(|folder| lies_in(&entry.film, folder))
    }

    /// The film that plays now leaves no trace.
    pub fn is_unrecorded(&self) -> bool {
        let film = self.current.lock().unwrap().film.clone();
        self.leaves_out(&film)
    }

    fn leaves_out(&self, film: &str) -> bool {
        let folders = self.unrecorded.lock().unwrap().clone();
        folders.iter().any(|folder| is_reached_in(film, folder))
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
        self.forget_if(|entry| identifier.is_none_or(|name| name == entry.identifier));
    }

    fn forget_if(&self, is_meant: impl Fn(&Entry) -> bool) {
        let mut entries = self.entries.lock().unwrap();
        let (gone, kept) = entries.drain(..).partition(|entry| is_meant(entry));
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
        if self.leaves_out(&current.film) {
            return None;
        }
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
#[path = "keeper_tests.rs"]
mod tests;
