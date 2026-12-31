//! `extension.json`, which every extension describes itself with.

use std::collections::BTreeMap;
use std::path::{Component, Path};

use serde::{Deserialize, Serialize};

pub const FILE_NAME: &str = "extension.json";
const LONGEST_IDENTIFIER: usize = 80;

/// The same words in every language the author wrote them in.
pub type Words = BTreeMap<String, String>;

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Panel,
    Effect,
    Script,
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Permission {
    /// What is playing, and where it stands.
    ReadPlayback,
    /// Play, pause, seek and change the volume.
    ControlPlayback,
    /// Remember things of its own.
    Storage,
    /// Reach the addresses it names, and no others.
    Network,
    /// Draw over the film.
    Overlay,
    /// Bring entries for the menu, with keys.
    Commands,
    /// See and change what plays next.
    Queue,
    /// Look for subtitles.
    Subtitles,
    /// Read and set what `config/extension-engine.json` lists of mpv.
    Engine,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Manifest {
    pub identifier: String,
    pub version: String,
    pub kind: Kind,
    pub name: Words,
    pub description: Words,
    pub author: String,
    pub icon: String,
    #[serde(default)]
    pub website: Option<String>,
    #[serde(default)]
    pub permissions: Vec<Permission>,
    /// Where a panel with the network permission may go, such as `https://example.com`.
    #[serde(default)]
    pub addresses: Vec<String>,
    /// The page of a panel, or the files mpv loads for an effect or a script.
    pub files: Vec<String>,
    /// The page that is drawn over the film.
    #[serde(default)]
    pub overlay: Option<String>,
    #[serde(default)]
    pub commands: Vec<Command>,
}

/// Something a person can start, from the card of the extension or with a key.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Command {
    pub identifier: String,
    pub name: Words,
    pub icon: String,
    #[serde(default)]
    pub key: Option<String>,
}

impl Manifest {
    pub fn read(folder: &Path) -> Result<Self, String> {
        let file = folder.join(FILE_NAME);
        let text = std::fs::read_to_string(&file)
            .map_err(|problem| format!("{} cannot be read: {problem}", file.display()))?;
        let manifest: Self = serde_json::from_str(&text)
            .map_err(|problem| format!("{FILE_NAME} cannot be understood: {problem}"))?;
        manifest.check(folder)?;
        Ok(manifest)
    }

    fn check(&self, folder: &Path) -> Result<(), String> {
        if !is_identifier(&self.identifier) {
            return Err(format!("\"{}\" is not a usable identifier", self.identifier));
        }
        if self.files.is_empty() {
            return Err("it names no files".to_string());
        }
        for file in self.files.iter().chain(&self.overlay) {
            if !is_inside(file) || !folder.join(file).is_file() {
                return Err(format!("it names a file that is not in it: {file}"));
            }
        }
        if let Some(address) = self.addresses.iter().find(|address| !is_address(address)) {
            return Err(format!("\"{address}\" is not an address it can ask for"));
        }
        Ok(())
    }
}

/// It becomes the name of a folder and a part of an address.
pub fn is_identifier(text: &str) -> bool {
    let is_plain = |letter: char| letter.is_ascii_alphanumeric() || "-_.".contains(letter);
    let first_is_letter = text.starts_with(|letter: char| letter.is_ascii_alphanumeric());
    first_is_letter && text.len() <= LONGEST_IDENTIFIER && text.chars().all(is_plain)
}

/// A path that stays in the extension's own folder.
pub fn is_inside(file: &str) -> bool {
    let mut parts = Path::new(file).components();
    !file.is_empty() && parts.all(|part| matches!(part, Component::Normal(_)))
}

/// It is written into the rules of the page, so nothing but a plain address may stand there.
fn is_address(text: &str) -> bool {
    let rest = text.strip_prefix("https://").or_else(|| text.strip_prefix("http://127.0.0.1:"));
    let is_plain = |letter: char| letter.is_ascii_alphanumeric() || "-.:".contains(letter);
    rest.is_some_and(|rest| !rest.is_empty() && rest.chars().all(is_plain))
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;
    use serde_json::{json, Value};

    pub fn sample() -> Value {
        json!({
            "identifier": "example.clock",
            "version": "1.0.0",
            "kind": "panel",
            "name": { "en": "Clock" },
            "description": { "en": "Shows the time." },
            "author": "Somebody",
            "icon": "clock",
            "permissions": ["readPlayback"],
            "files": ["index.html"]
        })
    }

    pub fn write(folder: &Path, manifest: &Value) {
        std::fs::create_dir_all(folder).unwrap();
        std::fs::write(folder.join(FILE_NAME), manifest.to_string()).unwrap();
        std::fs::write(folder.join("index.html"), "<p>hello</p>").unwrap();
    }

    fn read_with(name: &str, change: impl Fn(&mut Value)) -> Result<Manifest, String> {
        let folder = TestFolder::new(name);
        let mut manifest = sample();
        change(&mut manifest);
        write(&folder.0, &manifest);
        Manifest::read(&folder.0)
    }

    #[test]
    fn a_whole_manifest_is_read() {
        let manifest = read_with("manifest", |_| ()).unwrap();
        assert_eq!(manifest.kind, Kind::Panel);
        assert_eq!(manifest.permissions, [Permission::ReadPlayback]);
    }

    #[test]
    fn nothing_outside_its_folder_can_be_named() {
        for file in ["../secret.html", "C:/Windows/win.ini", "", "missing.html"] {
            let read = read_with("outside", |manifest| manifest["files"] = json!([file]));
            assert!(read.is_err(), "{file}");
        }
    }

    #[test]
    fn an_identifier_is_a_plain_name() {
        for identifier in ["..", "a/b", "", ".hidden", "with space"] {
            assert!(!is_identifier(identifier), "{identifier}");
        }
        assert!(is_identifier("example.sleep-timer"));
    }

    #[test]
    fn an_address_cannot_carry_more_rules() {
        for address in ["*", "http://example.com", "https://a.com; script-src *", "https://"] {
            let read = read_with("address", |manifest| manifest["addresses"] = json!([address]));
            assert!(read.is_err(), "{address}");
        }
        assert!(is_address("http://127.0.0.1:18787"));
    }

    #[test]
    fn an_unknown_permission_is_refused() {
        assert!(read_with("unknown", |each| each["permissions"] = json!(["everything"])).is_err());
    }
}
