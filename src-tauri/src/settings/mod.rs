//! What the person chose. Only what differs from the shipped settings is worth keeping, but the
//! page always gets the whole.

pub mod commands;

use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde_json::{Map, Value};

use crate::storage;

const SHIPPED: &str = include_str!("../../../config/settings.json");
const FILE_NAME: &str = "settings.json";
/// The folders that the history leaves out.
pub const UNRECORDED: &str = "unrecordedFolders";

pub struct Settings {
    file: PathBuf,
    chosen: Mutex<Map<String, Value>>,
}

impl Settings {
    pub fn open(folder: &Path) -> Self {
        let file = folder.join(FILE_NAME);
        let chosen = storage::read(&file).unwrap_or_default();
        Self { file, chosen: Mutex::new(chosen) }
    }

    pub fn whole(&self) -> Map<String, Value> {
        let mut whole = shipped();
        whole.extend(self.chosen.lock().unwrap().clone());
        whole
    }

    /// Unknown names are refused: they are a mistake of the page, not a choice.
    pub fn change(&self, changes: Map<String, Value>) -> Result<Map<String, Value>, String> {
        let known = shipped();
        if let Some(name) = changes.keys().find(|name| !known.contains_key(*name)) {
            return Err(format!("there is no setting \"{name}\""));
        }
        {
            let mut chosen = self.chosen.lock().unwrap();
            chosen.extend(changes);
            chosen.retain(|name, value| known.get(name) != Some(value));
            storage::write(&self.file, &*chosen).map_err(|problem| problem.to_string())?;
        }
        Ok(self.whole())
    }

    pub fn is_on(&self, name: &str) -> bool {
        self.whole().get(name).and_then(Value::as_bool).unwrap_or_default()
    }

    pub fn text(&self, name: &str) -> Option<String> {
        self.whole().get(name).and_then(Value::as_str).map(str::to_string)
    }

    pub fn texts(&self, name: &str) -> Vec<String> {
        let whole = self.whole();
        let listed = whole.get(name).and_then(Value::as_array);
        let texts = listed.into_iter().flatten().filter_map(Value::as_str);
        texts.map(str::to_string).collect()
    }

    pub fn number(&self, name: &str) -> Option<f64> {
        self.whole().get(name).and_then(Value::as_f64)
    }
}

fn shipped() -> Map<String, Value> {
    serde_json::from_str(SHIPPED).expect("config/settings.json is valid")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;
    use serde_json::json;

    fn changes(value: Value) -> Map<String, Value> {
        value.as_object().unwrap().clone()
    }

    #[test]
    fn a_choice_is_there_after_the_next_start() {
        let folder = TestFolder::new("settings");
        Settings::open(&folder.0).change(changes(json!({ "skipSeconds": 5 }))).unwrap();
        let again = Settings::open(&folder.0);
        assert_eq!(again.number("skipSeconds"), Some(5.0));
        assert!(again.texts("audioLanguages").is_empty());
        assert!(again.is_on("showsPreview"), "the rest is as shipped");
    }

    #[test]
    fn a_choice_taken_back_follows_the_shipped_setting_again() {
        let folder = TestFolder::new("settings-back");
        let settings = Settings::open(&folder.0);
        settings.change(changes(json!({ "skipSeconds": 5 }))).unwrap();
        settings.change(changes(json!({ "skipSeconds": 10 }))).unwrap();
        assert!(settings.chosen.lock().unwrap().is_empty());
    }

    #[test]
    fn an_unknown_name_is_refused() {
        let folder = TestFolder::new("settings-unknown");
        assert!(Settings::open(&folder.0).change(changes(json!({ "nonsense": 1 }))).is_err());
    }
}
