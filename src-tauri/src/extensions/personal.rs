//! The scripts a person already has in their mpv folder, shown beside the extensions and switched
//! on and off the same way. Their files are never changed.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use serde::Deserialize;

use super::manifest::{Kind, Manifest, Words};

const KNOWN: &str = include_str!("../../../config/personal-scripts.json");
const SCRIPT_FOLDER: &str = "scripts";
const PORTABLE_FOLDER: &str = "portable_config";
const NAMED_FOLDER: &str = "MPV_HOME";
/// The variable that names a folder, and the folder of mpv in it.
#[cfg(windows)]
const USUAL_PLACE: (&str, &str) = ("APPDATA", "mpv");
#[cfg(target_os = "macos")]
const USUAL_PLACE: (&str, &str) = ("HOME", ".config/mpv");
const PREFIX: &str = "personal.";
const ENTRY_FILES: [&str; 2] = ["main.lua", "main.js"];
const SCRIPT_KINDS: [&str; 2] = ["lua", "js"];
const USUAL_ICON: &str = "file-code";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct KnownScript {
    icon: String,
    /// It does what this window does too, so it is off until the person wants it.
    stands_in_the_way: bool,
    description: Words,
}

pub struct PersonalScript {
    pub manifest: Manifest,
    pub path: PathBuf,
    pub is_on_at_first: bool,
}

fn known() -> &'static BTreeMap<String, KnownScript> {
    static SCRIPTS: OnceLock<BTreeMap<String, KnownScript>> = OnceLock::new();
    SCRIPTS.get_or_init(|| serde_json::from_str(KNOWN).expect("personal-scripts.json is valid"))
}

/// The same folder that mpv reads.
pub fn configuration_folder(engine: Option<&Path>) -> Option<PathBuf> {
    let named = std::env::var_os(NAMED_FOLDER).map(PathBuf::from);
    let usual = std::env::var_os(USUAL_PLACE.0).map(|home| PathBuf::from(home).join(USUAL_PLACE.1));
    first_folder(named, engine, usual)
}

/// One that is named in the environment is the only one. Then comes the one beside mpv, and last
/// the person's own.
fn first_folder(
    named: Option<PathBuf>,
    engine: Option<&Path>,
    usual: Option<PathBuf>,
) -> Option<PathBuf> {
    if named.is_some() {
        return named.filter(|folder| folder.is_dir());
    }
    let portable = engine.and_then(Path::parent).map(|folder| folder.join(PORTABLE_FOLDER));
    portable.into_iter().chain(usual).find(|folder| folder.is_dir())
}

pub fn scripts(configuration_folder: &Path) -> Vec<PersonalScript> {
    let Ok(entries) = std::fs::read_dir(configuration_folder.join(SCRIPT_FOLDER)) else {
        return Vec::new();
    };
    let mut scripts: Vec<_> = entries.flatten().filter_map(|entry| script(entry.path())).collect();
    scripts.sort_by(|one, other| one.manifest.identifier.cmp(&other.manifest.identifier));
    scripts
}

fn script(path: PathBuf) -> Option<PersonalScript> {
    let kind = path.extension().and_then(|kind| kind.to_str()).unwrap_or_default();
    let is_script = path.is_file() && SCRIPT_KINDS.contains(&kind);
    let is_folder = ENTRY_FILES.iter().any(|entry| path.join(entry).is_file());
    if !is_script && !is_folder {
        return None;
    }
    let name = if is_folder { path.file_name() } else { path.file_stem() }?;
    let name = name.to_string_lossy().into_owned();
    let known = known().get(&name.to_lowercase());
    let manifest = Manifest {
        identifier: format!("{PREFIX}{name}"),
        version: String::new(),
        kind: Kind::Script,
        name: Words::from([("en".to_string(), name)]),
        description: known.map(|known| known.description.clone()).unwrap_or_default(),
        author: String::new(),
        icon: known.map_or(USUAL_ICON, |known| &known.icon).to_string(),
        website: None,
        permissions: Vec::new(),
        addresses: Vec::new(),
        overlay: None,
        commands: Vec::new(),
        files: Vec::new(),
    };
    let is_on_at_first = !known.is_some_and(|known| known.stands_in_the_way);
    Some(PersonalScript { manifest, path, is_on_at_first })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;

    #[test]
    fn the_folder_is_the_one_that_mpv_reads() {
        let folder = TestFolder::new("personal-folder");
        let [named, usual] = ["named", "usual"].map(|name| folder.0.join(name));
        let portable = folder.0.join(PORTABLE_FOLDER);
        for each in [&named, &usual, &portable] {
            std::fs::create_dir_all(each).unwrap();
        }
        let engine = folder.0.join("mpv.exe");
        let find = |named: Option<&PathBuf>, engine: Option<&Path>| {
            first_folder(named.cloned(), engine, Some(usual.clone()))
        };
        assert_eq!(find(Some(&named), Some(&engine)), Some(named.clone()));
        assert_eq!(find(None, Some(&engine)), Some(portable));
        assert_eq!(find(None, None), Some(usual.clone()));
        assert_eq!(find(Some(&folder.0.join("gone")), Some(&engine)), None);
    }

    #[test]
    fn scripts_and_script_folders_are_found_and_doubles_are_off() {
        let folder = TestFolder::new("personal");
        let place = folder.0.join(SCRIPT_FOLDER);
        std::fs::create_dir_all(place.join("uosc")).unwrap();
        std::fs::create_dir_all(place.join("only-data")).unwrap();
        std::fs::write(place.join("uosc/main.lua"), "").unwrap();
        std::fs::write(place.join("my-keys.lua"), "").unwrap();
        std::fs::write(place.join("notes.txt"), "").unwrap();
        let found: Vec<_> = scripts(&folder.0)
            .into_iter()
            .map(|script| (script.manifest.identifier, script.is_on_at_first))
            .collect();
        let expected =
            [("personal.my-keys".to_string(), true), ("personal.uosc".to_string(), false)];
        assert_eq!(found, expected);
    }
}
