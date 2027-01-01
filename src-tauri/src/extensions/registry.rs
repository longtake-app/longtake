//! Every extension there is, and which of them are on.

use std::path::{Path, PathBuf};

use serde::Serialize;
use serde_json::{json, Map, Value};

use super::manifest::{Kind, Manifest};
use super::personal;
use super::sources::adoption::stands_for_folder;
use super::sources::origin::{self, Origin};
use crate::settings::Settings;

const SETTING: &str = "extensions";
const RULES: &str = "effectRules";
const ENABLED: &str = "isEnabled";
const UPDATES_ITSELF: &str = "updatesItself";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Source {
    /// Came with the program.
    Shipped,
    /// The person put it in.
    Installed,
    /// Lies in the person's mpv folder.
    Personal,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Extension {
    #[serde(flatten)]
    pub manifest: Manifest,
    pub source: Source,
    pub is_enabled: bool,
    /// A newer version is put in without asking, as long as it wants no more than this one.
    pub updates_itself: bool,
    pub folder: PathBuf,
    /// Where it was fetched, when it was.
    pub origin: Option<Origin>,
}

pub struct Places {
    pub shipped: PathBuf,
    pub installed: PathBuf,
    pub personal: Option<PathBuf>,
}

pub fn list(places: &Places, settings: &Settings) -> Vec<Extension> {
    let choices = choices(settings);
    let mut extensions = Vec::new();
    for (folder, source) in
        [(&places.shipped, Source::Shipped), (&places.installed, Source::Installed)]
    {
        for manifest_folder in folders_in(folder) {
            match Manifest::read(&manifest_folder) {
                Ok(manifest) => {
                    let is_enabled = is_enabled(&choices, &manifest.identifier, false);
                    let updates = choice(&choices, &manifest.identifier, UPDATES_ITSELF);
                    extensions.push(Extension {
                        updates_itself: updates.unwrap_or(false),
                        manifest,
                        source,
                        is_enabled,
                        origin: origin::read(&manifest_folder),
                        folder: manifest_folder,
                    });
                }
                Err(problem) => eprintln!("{}: {problem}", manifest_folder.display()),
            }
        }
    }
    let personal = places.personal.as_deref().map(personal::scripts).unwrap_or_default();
    extensions.extend(personal.into_iter().map(|script| Extension {
        is_enabled: is_enabled(&choices, &script.manifest.identifier, script.is_on_at_first),
        manifest: script.manifest,
        source: Source::Personal,
        folder: script.path,
        origin: None,
        updates_itself: false,
    }));
    extensions
}

/// Nothing from elsewhere may pass for one of these and take over what the person allowed it.
pub fn is_shipped(places: &Places, identifier: &str) -> bool {
    let mut manifests = folders_in(&places.shipped).into_iter().map(|each| Manifest::read(&each));
    manifests.any(|manifest| manifest.is_ok_and(|manifest| manifest.identifier == identifier))
}

pub fn set_enabled(settings: &Settings, identifier: &str, is_enabled: bool) -> Result<(), String> {
    choose(settings, identifier, ENABLED, is_enabled)
}

pub fn set_updates_itself(
    settings: &Settings,
    identifier: &str,
    updates_itself: bool,
) -> Result<(), String> {
    choose(settings, identifier, UPDATES_ITSELF, updates_itself)
}

fn choose(settings: &Settings, identifier: &str, name: &str, is_on: bool) -> Result<(), String> {
    let mut choices = choices(settings);
    let choice = choices.entry(identifier).or_insert_with(|| json!({}));
    choice[name] = is_on.into();
    settings.change(Map::from_iter([(SETTING.to_string(), Value::Object(choices))])).map(drop)
}

/// Effects with a rule of their own wait until the film is known: the page switches them on.
pub fn without_ruled(extensions: Vec<Extension>, settings: &Settings) -> Vec<Extension> {
    let whole = settings.whole();
    let rules = whole.get(RULES).and_then(Value::as_object);
    let is_ruled = |each: &Extension| {
        let is_effect = each.manifest.kind == Kind::Effect;
        is_effect && rules.is_some_and(|rules| rules.contains_key(&each.manifest.identifier))
    };
    extensions.into_iter().filter(|each| !is_ruled(each)).collect()
}

/// The files mpv is to load for everything of this kind that is on.
pub fn engine_files(extensions: &[Extension], kind: Kind) -> Vec<String> {
    let chosen = extensions.iter().filter(|each| each.is_enabled && each.manifest.kind == kind);
    chosen.flat_map(files_of).map(|file| file.to_string_lossy().into_owned()).collect()
}

fn files_of(extension: &Extension) -> Vec<PathBuf> {
    match extension.source {
        Source::Personal => vec![extension.folder.clone()],
        _ => extension.manifest.files.iter().map(|file| loaded(extension, file)).collect(),
    }
}

/// mpv takes a script of several files as the folder they lie in.
fn loaded(extension: &Extension, file: &str) -> PathBuf {
    let whole = extension.folder.join(file);
    let is_folder = extension.manifest.kind == Kind::Script && stands_for_folder(&whole);
    let folder = whole.parent().filter(|_| is_folder).map(Path::to_path_buf);
    folder.unwrap_or(whole)
}

fn choices(settings: &Settings) -> Map<String, Value> {
    settings.whole().get(SETTING).and_then(Value::as_object).cloned().unwrap_or_default()
}

fn is_enabled(choices: &Map<String, Value>, identifier: &str, at_first: bool) -> bool {
    choice(choices, identifier, ENABLED).unwrap_or(at_first)
}

fn choice(choices: &Map<String, Value>, identifier: &str, name: &str) -> Option<bool> {
    choices.get(identifier)?.get(name)?.as_bool()
}

fn folders_in(folder: &Path) -> Vec<PathBuf> {
    let entries = std::fs::read_dir(folder).into_iter().flatten().flatten();
    let paths = entries.map(|entry| entry.path());
    let mut folders: Vec<_> = paths.filter(|path| path.is_dir()).collect();
    folders.sort();
    folders
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::extensions::manifest::tests::{sample, write};
    use crate::storage::test_folder::TestFolder;

    fn places(folder: &Path) -> Places {
        Places { shipped: folder.join("shipped"), installed: folder.join("own"), personal: None }
    }

    #[test]
    fn an_extension_is_off_until_it_is_switched_on() {
        let folder = TestFolder::new("registry");
        let places = places(&folder.0);
        write(&places.shipped.join("clock"), &sample());
        let settings = Settings::open(&folder.0);
        assert!(!list(&places, &settings)[0].is_enabled);
        assert!(is_shipped(&places, "example.clock") && !is_shipped(&places, "example.other"));
        set_enabled(&settings, "example.clock", true).unwrap();
        assert!(list(&places, &settings)[0].is_enabled);
        set_updates_itself(&settings, "example.clock", true).unwrap();
        let [clock] = list(&places, &settings).try_into().unwrap();
        assert!(clock.is_enabled && clock.updates_itself, "one choice leaves the other alone");
    }

    #[test]
    fn only_what_is_on_reaches_the_engine() {
        let folder = TestFolder::new("registry-files");
        let places = places(&folder.0);
        let mut effect = sample();
        effect["kind"] = json!("effect");
        write(&places.installed.join("glow"), &effect);
        let settings = Settings::open(&folder.0);
        assert!(engine_files(&list(&places, &settings), Kind::Effect).is_empty());
        set_enabled(&settings, "example.clock", true).unwrap();
        let extensions = list(&places, &settings);
        assert_eq!(engine_files(&extensions, Kind::Effect).len(), 1);
        assert!(engine_files(&extensions, Kind::Script).is_empty());
        let rule = json!({ "effectRules": { "example.clock": { "skipsHdr": true } } });
        settings.change(rule.as_object().unwrap().clone()).unwrap();
        assert!(engine_files(&without_ruled(extensions, &settings), Kind::Effect).is_empty());
    }

    #[test]
    fn a_broken_one_does_not_hide_the_others() {
        let folder = TestFolder::new("registry-broken");
        let places = places(&folder.0);
        write(&places.installed.join("good"), &sample());
        std::fs::create_dir_all(places.installed.join("empty")).unwrap();
        assert_eq!(list(&places, &Settings::open(&folder.0)).len(), 1);
    }

    #[test]
    fn a_script_of_several_files_is_given_as_its_folder() {
        let folder = TestFolder::new("registry-folder");
        let places = places(&folder.0);
        let mut script = sample();
        script["kind"] = json!("script");
        script["files"] = json!(["main.lua"]);
        let own = places.installed.join("several");
        write(&own, &script);
        std::fs::write(own.join("main.lua"), "").unwrap();
        let settings = Settings::open(&folder.0);
        set_enabled(&settings, "example.clock", true).unwrap();
        let files = engine_files(&list(&places, &settings), Kind::Script);
        assert_eq!(files, [own.to_string_lossy()]);
    }
}
