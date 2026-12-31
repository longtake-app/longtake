//! Makes an extension of a project that was made for mpv and knows nothing of this player.

use std::fs;
use std::path::{Path, PathBuf};

use serde::Deserialize;
use serde_json::json;

use crate::configuration::shipped;
use crate::extensions::installer::{copy_folder, manifest_folder, Allowance};
use crate::extensions::manifest::{Kind, Manifest, FILE_NAME};
use crate::storage;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AdoptionConfiguration {
    script_endings: Vec<String>,
    effect_endings: Vec<String>,
    /// The file that makes a whole folder one script.
    folder_scripts: Vec<String>,
    /// What a script for mpv says somewhere, and one for a website does not.
    script_sign: String,
    ignored_folders: Vec<String>,
    deepest_folder: usize,
    most_choices: usize,
}

pub struct Project {
    pub folder: PathBuf,
    pub identifier: String,
    pub name: String,
    pub author: String,
    pub website: String,
    pub version: String,
    pub description: String,
}

struct Found {
    file: PathBuf,
    kind: Kind,
}

/// Writes the extension to `target`, and names everything in the project that could be chosen.
pub fn adopt(
    project: &Project,
    chosen: Option<&str>,
    target: &Path,
) -> Result<Vec<String>, String> {
    let whole = &mut Allowance::default();
    if let Some(ready) = manifest_folder(&project.folder) {
        copy_folder(&ready, target, whole)?;
        return Ok(Vec::new());
    }
    let root = only_folder_in(&project.folder);
    let mut found = Vec::new();
    look_into(&root, 0, &mut found);
    found.sort_by_key(|each| (each.file.components().count(), each.file.clone()));
    let name = |each: &Found| shown(&root, &each.file);
    let choices: Vec<String> = found.iter().map(name).collect();
    let position = match chosen {
        Some(chosen) => choices.iter().position(|choice| choice == chosen),
        None => (!found.is_empty()).then_some(0),
    };
    let picked = position.map(|position| &found[position]);
    let picked = picked.ok_or("there is no script and no effect for mpv in it")?;
    let file = PathBuf::from(picked.file.file_name().unwrap_or_default());
    if stands_for_folder(&picked.file) {
        copy_folder(picked.file.parent().unwrap_or(&root), target, whole)?;
    } else {
        fs::create_dir_all(target).map_err(|problem| problem.to_string())?;
        fs::copy(&picked.file, target.join(&file)).map_err(|problem| problem.to_string())?;
    }
    let is_one_of_many = choices.len() > 1;
    let manifest = describe(project, picked, &file, is_one_of_many)?;
    storage::write(&target.join(FILE_NAME), &manifest).map_err(|problem| problem.to_string())?;
    Ok(choices)
}

fn describe(
    project: &Project,
    found: &Found,
    file: &Path,
    is_one_of_many: bool,
) -> Result<Manifest, String> {
    let named_after = if stands_for_folder(&found.file) { found.file.parent() } else { Some(file) };
    let stem = named_after.and_then(Path::file_stem).unwrap_or_default().to_string_lossy();
    let is_plain = |letter: &char| letter.is_ascii_alphanumeric() || "-_".contains(*letter);
    let suffix: String = stem.to_lowercase().chars().filter(is_plain).collect();
    let (identifier, name) = if is_one_of_many {
        (format!("{}.{suffix}", project.identifier), stem.into_owned())
    } else {
        (project.identifier.clone(), project.name.clone())
    };
    let icon = if found.kind == Kind::Effect { "sparkles" } else { "file-code" };
    let manifest = json!({
        "identifier": identifier,
        "version": project.version,
        "kind": found.kind,
        "name": { "en": name },
        "description": { "en": project.description },
        "author": project.author,
        "icon": icon,
        "website": project.website,
        "files": [file],
    });
    serde_json::from_value(manifest).map_err(|problem| problem.to_string())
}

fn look_into(folder: &Path, depth: usize, found: &mut Vec<Found>) {
    let configuration = &shipped().adoption;
    if depth > configuration.deepest_folder {
        return;
    }
    let entries = fs::read_dir(folder).into_iter().flatten().flatten();
    let paths: Vec<_> = entries.map(|entry| entry.path()).collect();
    // The other files beside it are its parts.
    if let Some(main) = paths.iter().find(|path| stands_for_folder(path) && is_script(path)) {
        found.push(Found { file: main.clone(), kind: Kind::Script });
        return;
    }
    for path in paths {
        if found.len() >= configuration.most_choices {
            return;
        }
        let name = path.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
        if path.is_dir() {
            if !configuration.ignored_folders.contains(&name) {
                look_into(&path, depth + 1, found);
            }
        } else if has_ending(&path, &configuration.effect_endings) {
            found.push(Found { file: path, kind: Kind::Effect });
        } else if is_script(&path) {
            found.push(Found { file: path, kind: Kind::Script });
        }
    }
}

fn is_script(file: &Path) -> bool {
    let AdoptionConfiguration { script_endings, script_sign, .. } = &shipped().adoption;
    let speaks_to_mpv = || fs::read_to_string(file).is_ok_and(|text| text.contains(script_sign));
    has_ending(file, script_endings) && speaks_to_mpv()
}

pub fn stands_for_folder(file: &Path) -> bool {
    let name = file.file_name().unwrap_or_default().to_string_lossy();
    shipped().adoption.folder_scripts.iter().any(|known| *known == name)
}

fn has_ending(file: &Path, endings: &[String]) -> bool {
    let ending = file.extension().unwrap_or_default().to_string_lossy().to_lowercase();
    endings.contains(&ending)
}

/// GitHub packs everything into one folder.
fn only_folder_in(folder: &Path) -> PathBuf {
    let entries = fs::read_dir(folder).into_iter().flatten().flatten().map(|entry| entry.path());
    let inside: Vec<_> = entries.collect();
    match inside.as_slice() {
        [only] if only.is_dir() => only.clone(),
        _ => folder.to_path_buf(),
    }
}

fn shown(root: &Path, file: &Path) -> String {
    file.strip_prefix(root).unwrap_or(file).to_string_lossy().replace('\\', "/")
}

#[cfg(test)]
#[path = "adoption_tests.rs"]
mod tests;
