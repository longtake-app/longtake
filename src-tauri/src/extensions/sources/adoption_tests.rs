use super::*;
use crate::extensions::manifest::tests::{sample, write};
use crate::storage::test_folder::TestFolder;

const SCRIPT: &str = "mp.add_key_binding('x', function() end)";

fn project(folder: &TestFolder, files: &[(&str, &str)]) -> Project {
    let root = folder.0.join("project/thing-1.0");
    fs::create_dir_all(&root).unwrap();
    for (name, content) in files {
        let file = root.join(name);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(file, content).unwrap();
    }
    Project {
        folder: folder.0.join("project"),
        identifier: "github.somebody.thing".to_string(),
        name: "thing".to_string(),
        author: "somebody".to_string(),
        website: "https://github.com/somebody/thing".to_string(),
        version: "1.0".to_string(),
        description: "Does a thing.".to_string(),
    }
}

#[test]
fn a_lone_script_becomes_an_extension() {
    let folder = TestFolder::new("adopt-lone");
    let project = project(&folder, &[("README.md", "mp."), ("thing.lua", SCRIPT)]);
    let target = folder.0.join("extension");
    assert_eq!(adopt(&project, None, &target).unwrap(), ["thing.lua"]);
    let manifest = Manifest::read(&target).unwrap();
    assert_eq!(
        (manifest.kind, manifest.identifier.as_str()),
        (Kind::Script, "github.somebody.thing")
    );
    assert!(!target.join("README.md").exists());
}

#[test]
fn a_folder_with_a_main_file_stays_together() {
    let folder = TestFolder::new("adopt-folder");
    let files = [("main.lua", SCRIPT), ("parts/helper.lua", SCRIPT)];
    let project = project(&folder, &files);
    let target = folder.0.join("extension");
    assert_eq!(adopt(&project, None, &target).unwrap(), ["main.lua"]);
    assert!(target.join("parts/helper.lua").is_file());
}

#[test]
fn one_of_several_can_be_chosen() {
    let folder = TestFolder::new("adopt-several");
    let files = [("scripts/one.lua", SCRIPT), ("shaders/Glow.glsl", "//!HOOK MAIN")];
    let project = project(&folder, &files);
    let target = folder.0.join("extension");
    let choices = adopt(&project, Some("shaders/Glow.glsl"), &target).unwrap();
    assert_eq!(choices, ["scripts/one.lua", "shaders/Glow.glsl"]);
    let manifest = Manifest::read(&target).unwrap();
    assert_eq!(manifest.kind, Kind::Effect);
    assert_eq!(manifest.identifier, "github.somebody.thing.glow");
    assert!(adopt(&project, Some("../../secret.lua"), &folder.0.join("other")).is_err());
}

#[test]
fn a_website_is_not_taken_for_a_script() {
    let folder = TestFolder::new("adopt-nothing");
    let project = project(&folder, &[("index.js", "document.title"), ("tests/a.lua", SCRIPT)]);
    assert!(adopt(&project, None, &folder.0.join("extension")).is_err());
}

#[test]
fn one_that_was_made_for_this_player_is_taken_as_it_is() {
    let folder = TestFolder::new("adopt-ready");
    let project = project(&folder, &[]);
    write(&folder.0.join("project/thing-1.0"), &sample());
    let target = folder.0.join("extension");
    assert!(adopt(&project, None, &target).unwrap().is_empty());
    assert_eq!(Manifest::read(&target).unwrap().identifier, "example.clock");
}
