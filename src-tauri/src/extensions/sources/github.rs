//! Any project on GitHub: the newest release, or the newest state where there are no releases.

use std::fs;
use std::path::{Path, PathBuf};

use serde::de::DeserializeOwned;
use serde::Deserialize;

use super::adoption::{self, Project};
use super::origin::{self, Origin};
use super::web::{self, Problem};
use crate::extensions::installer;

const SITE: &str = "https://github.com/";
const QUESTIONS: &str = "https://api.github.com/repos";
const ARCHIVES: &str = "https://codeload.github.com";
/// So much of the long name of a change says which one it is.
const SHORT_CHANGE: usize = 7;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Repository {
    pub owner: String,
    pub name: String,
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
}

#[derive(Deserialize)]
struct Change {
    sha: String,
}

#[derive(Deserialize)]
struct Facts {
    description: Option<String>,
}

pub struct Revision {
    /// How GitHub finds it.
    pub name: String,
    /// How a person reads it.
    pub shown: String,
}

impl Repository {
    /// `https://github.com/owner/name`, with or without more behind it, or `owner/name`.
    pub fn read(text: &str) -> Result<Self, String> {
        let text = text.trim();
        let bare = text.trim_start_matches("https://").trim_start_matches("http://");
        let path = bare.trim_start_matches("www.").trim_start_matches("github.com/");
        let mut parts = path.split('/').map(|part| part.trim_end_matches(".git"));
        let is_name = |part: &&str| {
            let is_plain = |letter: char| letter.is_ascii_alphanumeric() || "-_.".contains(letter);
            !part.is_empty() && !part.starts_with('.') && part.chars().all(is_plain)
        };
        let elsewhere = text.contains("://") && !bare.contains("github.com/");
        match (parts.next().filter(is_name), parts.next().filter(is_name)) {
            (Some(owner), Some(name)) if !elsewhere => {
                Ok(Self { owner: owner.to_string(), name: name.to_string() })
            }
            _ => Err("that is not the address of a project on GitHub".to_string()),
        }
    }

    pub fn path(&self) -> String {
        format!("{}/{}", self.owner, self.name)
    }

    pub fn latest(&self) -> Result<Revision, String> {
        let release = ask::<Release>(&format!("{QUESTIONS}/{}/releases/latest", self.path()));
        match release {
            Ok(Release { tag_name }) => Ok(Revision { shown: tag_name.clone(), name: tag_name }),
            Err(Problem::Missing) => {
                let change = format!("{QUESTIONS}/{}/commits/HEAD", self.path());
                let Change { sha } = ask(&change)?;
                Ok(Revision { shown: sha.chars().take(SHORT_CHANGE).collect(), name: sha })
            }
            Err(problem) => Err(problem.into()),
        }
    }

    fn description(&self) -> Option<String> {
        ask::<Facts>(&format!("{QUESTIONS}/{}", self.path())).ok()?.description
    }
}

fn ask<Answer: DeserializeOwned>(address: &str) -> Result<Answer, Problem> {
    let text = web::fetch(address)?;
    serde_json::from_slice(&text).map_err(|problem| Problem::Other(problem.to_string()))
}

/// Fetches the project into the waiting folder. Gives back the folder of the extension in it and,
/// for a project that was not made for this player, everything in it that could be one.
pub fn fetch(
    address: &str,
    file: Option<String>,
    waiting: &Path,
) -> Result<(PathBuf, Vec<String>), String> {
    let repository = Repository::read(address)?;
    let revision = repository.latest()?;
    let packed = waiting.join("project.zip");
    let content = web::fetch(&format!("{ARCHIVES}/{}/zip/{}", repository.path(), revision.name))?;
    fs::write(&packed, content).map_err(|problem| problem.to_string())?;
    let unpacked = waiting.join("project");
    installer::unpack(&packed, &unpacked)?;
    let project = Project {
        folder: unpacked,
        identifier: format!("github.{}.{}", repository.owner, repository.name).to_lowercase(),
        name: repository.name.clone(),
        author: repository.owner.clone(),
        website: format!("{SITE}{}", repository.path()),
        version: revision.shown,
        description: repository.description().unwrap_or_default(),
    };
    let folder = waiting.join("extension");
    let choices = adoption::adopt(&project, file.as_deref(), &folder)?;
    let repository = repository.path();
    origin::write(&folder, &Origin::GitHub { repository, revision: revision.name, file })?;
    Ok((folder, choices))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_address_is_read_the_way_people_copy_it() {
        for text in [
            "https://github.com/po5/thumbfast",
            " https://github.com/po5/thumbfast/ ",
            "https://www.github.com/po5/thumbfast/blob/master/thumbfast.lua",
            "http://github.com/po5/thumbfast.git",
            "github.com/po5/thumbfast",
            "po5/thumbfast",
        ] {
            assert_eq!(Repository::read(text).unwrap().path(), "po5/thumbfast", "{text}");
        }
    }

    #[test]
    fn nothing_else_is_taken_for_a_project() {
        for text in [
            "",
            "thumbfast",
            "https://example.com/po5/thumbfast",
            "https://github.com/po5",
            "../../secret",
            "po5/thumb fast",
            "po5/thumbfast?x=1",
        ] {
            assert!(Repository::read(text).is_err(), "{text}");
        }
    }

    /// Asks the network: `cargo test --lib -- --ignored`.
    #[test]
    #[ignore = "asks the network"]
    fn projects_of_every_kind_can_be_fetched() {
        use crate::extensions::manifest::{Kind, Manifest};
        use crate::storage::test_folder::TestFolder;

        for (address, kind) in [
            ("https://github.com/po5/thumbfast", Kind::Script),
            ("https://github.com/CogentRedTester/mpv-file-browser", Kind::Script),
            ("https://github.com/Artoriuz/ArtCNN", Kind::Effect),
        ] {
            let folder = TestFolder::new("github-fetch");
            let (extension, choices) = fetch(address, None, &folder.0).unwrap();
            let manifest = Manifest::read(&extension).unwrap();
            assert_eq!(manifest.kind, kind, "{address}");
            println!("{address}: {} {} {choices:?}", manifest.identifier, manifest.version);
        }
    }
}
