//! The list of extensions that were looked through, each at one fixed version.
//!
//! One comes with the program (`config/catalogue.json`). A newer one is fetched from the store when
//! the person looks through it, and is kept for the days without a network.

use std::path::Path;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};

use super::origin::{self, Origin};
use super::web;
use crate::configuration;
use crate::extensions::installer;
use crate::extensions::manifest::{is_identifier, is_inside, Manifest, Words, FILE_NAME};
use crate::storage;

const SHIPPED: &str = include_str!("../../../../config/catalogue.json");
const KEPT_FILE: &str = "catalogue.json";
const PACKED_FILE: &str = "package.zip";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoreConfiguration {
    /// Everything of the store lies below it.
    address: String,
    list: String,
    rest_minutes: u64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Catalogue {
    /// As `2026-12-31T12:00:00.000Z`, so that the later one is also the greater text.
    pub made_at: String,
    /// Lists by others, to look around in.
    more_sources: Vec<Place>,
    #[serde(deserialize_with = "understood")]
    pub entries: Vec<Entry>,
    /// Those that turned out to be harmful.
    #[serde(default)]
    pub withdrawn: Vec<Withdrawn>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
struct Place {
    name: String,
    address: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Withdrawn {
    pub identifier: String,
    #[serde(default)]
    reason: Words,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Entry {
    pub manifest: Manifest,
    licence: String,
    /// What the code of a script was seen to do, such as `network`.
    #[serde(default)]
    reaches: Vec<String>,
    #[serde(default)]
    downloads: Vec<Download>,
    #[serde(default)]
    package: Option<Package>,
    #[serde(default)]
    icon: Option<String>,
    #[serde(default)]
    pictures: Vec<String>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
struct Download {
    file: String,
    address: String,
    /// SHA-256 of the file that was looked through. Another file is not taken.
    checksum: String,
}

/// The whole extension in one packed file of the store.
#[derive(Clone, Debug, Deserialize, Serialize)]
struct Package {
    address: String,
    checksum: String,
}

/// A later store may hold what this version knows nothing of. That is left out, not the rest.
fn understood<'de, Source>(source: Source) -> Result<Vec<Entry>, Source::Error>
where
    Source: serde::Deserializer<'de>,
{
    let all = Vec::<Value>::deserialize(source)?;
    let entries = all.into_iter().filter_map(|entry| serde_json::from_value(entry).ok());
    Ok(entries.filter(Entry::is_sound).collect())
}

impl Catalogue {
    fn read(text: &[u8]) -> Result<Self, String> {
        serde_json::from_slice(text).map_err(|problem| problem.to_string())
    }

    pub fn shipped() -> Self {
        Self::read(SHIPPED.as_bytes()).expect("config/catalogue.json is valid")
    }

    /// The later of the one that came with the program and the one that was fetched last.
    pub fn current(data: &Path) -> Self {
        let shipped = Self::shipped();
        let kept = storage::read::<Self>(&data.join(KEPT_FILE));
        kept.filter(|kept| kept.made_at > shipped.made_at).unwrap_or(shipped)
    }

    /// Asks the store, unless it was asked a moment ago. An older list never takes the place of a
    /// newer one: it could bring back what was withdrawn.
    pub fn renewed(data: &Path) -> Result<Self, String> {
        let held = Self::current(data);
        let store = &configuration::shipped().store;
        let file = data.join(KEPT_FILE);
        if storage::age(&file).is_some_and(|age| age.as_secs() < store.rest_minutes * 60) {
            return Ok(held);
        }
        let fetched = Self::read(&web::fetch(&format!("{}{}", store.address, store.list))?)?;
        let newest = if fetched.made_at >= held.made_at { fetched } else { held };
        storage::write(&file, &newest).map_err(|problem| problem.to_string())?;
        Ok(newest)
    }

    pub fn find(&self, identifier: &str) -> Option<&Entry> {
        self.entries.iter().find(|entry| entry.manifest.identifier == identifier)
    }

    pub fn has_withdrawn(&self, identifier: &str) -> bool {
        self.withdrawn.iter().any(|each| each.identifier == identifier)
    }

    pub fn fetch(&self, identifier: &str, folder: &Path) -> Result<(), String> {
        let missing = || format!("\"{identifier}\" is not in the list");
        self.find(identifier).ok_or_else(missing)?.fetch(folder)
    }
}

impl Entry {
    /// Nothing in a list leads anywhere but to the store and to the hosts of the configuration.
    fn is_sound(&self) -> bool {
        let store = &configuration::shipped().store.address;
        let own = self.package.iter().map(|package| &package.address);
        let mut own = own.chain(&self.icon).chain(&self.pictures);
        is_identifier(&self.manifest.identifier)
            && own.all(|address| address.starts_with(store) && web::is_known(address))
            && self.downloads.iter().all(|download| web::is_known(&download.address))
            // Either it lies in the store as a whole, or its files lie with another project.
            && self.package.is_some() == self.downloads.is_empty()
    }

    fn fetch(&self, folder: &Path) -> Result<(), String> {
        match &self.package {
            Some(package) => self.unpack(package, folder)?,
            None => {
                for download in &self.downloads {
                    download.place(&web::fetch(&download.address)?, folder)?;
                }
                write(&folder.join(FILE_NAME), &self.manifest)?;
            }
        }
        let identifier = self.manifest.identifier.clone();
        origin::write(folder, &Origin::Catalogue { identifier })
    }

    fn unpack(&self, package: &Package, folder: &Path) -> Result<(), String> {
        let content = web::fetch(&package.address)?;
        prove(&package.address, &content, &package.checksum)?;
        let packed = folder.with_extension(PACKED_FILE);
        std::fs::write(&packed, content).map_err(|problem| problem.to_string())?;
        installer::unpack(&packed, folder)?;
        self.expect_same(&Manifest::read(folder)?)
    }

    /// The person agrees to what the list says, so the package has to say the same.
    fn expect_same(&self, unpacked: &Manifest) -> Result<(), String> {
        let as_value = |manifest: &Manifest| serde_json::to_value(manifest).ok();
        if as_value(unpacked) == as_value(&self.manifest) {
            return Ok(());
        }
        Err(format!("the package of {} is not what the list says", self.manifest.identifier))
    }
}

impl Download {
    fn place(&self, content: &[u8], folder: &Path) -> Result<(), String> {
        prove(&self.file, content, &self.checksum)?;
        if !is_inside(&self.file) {
            return Err(format!("{} would land elsewhere", self.file));
        }
        std::fs::write(folder.join(&self.file), content).map_err(|problem| problem.to_string())
    }
}

fn write(file: &Path, content: &impl Serialize) -> Result<(), String> {
    storage::write(file, content).map_err(|problem| problem.to_string())
}

fn prove(name: &str, content: &[u8], expected: &str) -> Result<(), String> {
    if checksum(content) != expected {
        return Err(format!("{name} is not the file that was looked through"));
    }
    Ok(())
}

fn checksum(content: &[u8]) -> String {
    Sha256::digest(content).iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
#[path = "catalogue_tests.rs"]
mod tests;
