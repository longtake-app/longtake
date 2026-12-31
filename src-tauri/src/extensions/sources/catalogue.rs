//! `config/catalogue.json`: extensions that were looked through, each at one fixed version.

use std::path::Path;
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use super::origin::{self, Origin};
use super::web;
use crate::extensions::manifest::{is_inside, Manifest, FILE_NAME};
use crate::storage;

const SHIPPED: &str = include_str!("../../../../config/catalogue.json");

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Catalogue {
    /// Lists by others, to look around in.
    more_sources: Vec<Place>,
    pub entries: Vec<Entry>,
}

#[derive(Debug, Deserialize, Serialize)]
struct Place {
    name: String,
    address: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Entry {
    pub manifest: Manifest,
    licence: String,
    downloads: Vec<Download>,
}

#[derive(Debug, Deserialize, Serialize)]
struct Download {
    file: String,
    address: String,
    /// SHA-256 of the file that was looked through. Another file is not taken.
    checksum: String,
}

pub fn shipped() -> &'static Catalogue {
    static CATALOGUE: OnceLock<Catalogue> = OnceLock::new();
    CATALOGUE.get_or_init(|| serde_json::from_str(SHIPPED).expect("config/catalogue.json is valid"))
}

impl Catalogue {
    pub fn find(&self, identifier: &str) -> Option<&Entry> {
        self.entries.iter().find(|entry| entry.manifest.identifier == identifier)
    }
}

pub fn fetch(identifier: &str, folder: &Path) -> Result<(), String> {
    let missing = || format!("\"{identifier}\" is not in the list");
    let entry = shipped().find(identifier).ok_or_else(missing)?;
    for download in &entry.downloads {
        let content = web::fetch(&download.address)?;
        place(download, &content, folder)?;
    }
    let manifest = folder.join(FILE_NAME);
    storage::write(&manifest, &entry.manifest).map_err(|problem| problem.to_string())?;
    origin::write(folder, &Origin::Catalogue { identifier: identifier.to_string() })
}

fn place(download: &Download, content: &[u8], folder: &Path) -> Result<(), String> {
    if checksum(content) != download.checksum {
        return Err(format!("{} is not the file that was looked through", download.file));
    }
    if !is_inside(&download.file) {
        return Err(format!("{} would land elsewhere", download.file));
    }
    std::fs::write(folder.join(&download.file), content).map_err(|problem| problem.to_string())
}

fn checksum(content: &[u8]) -> String {
    Sha256::digest(content).iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
#[path = "catalogue_tests.rs"]
mod tests;
