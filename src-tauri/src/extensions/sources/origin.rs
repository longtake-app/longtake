//! Where an installed extension came from, so that a newer one can be found.

use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::storage;

const FILE_NAME: &str = "origin.json";

#[derive(Clone, Debug, Deserialize, PartialEq, Eq, Serialize)]
#[serde(tag = "from", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Origin {
    Catalogue {
        identifier: String,
    },
    #[serde(rename = "github")]
    GitHub {
        repository: String,
        /// The release or the change that was fetched.
        revision: String,
        /// The one that was chosen, in a project with several.
        file: Option<String>,
    },
}

pub fn read(folder: &Path) -> Option<Origin> {
    storage::read(&folder.join(FILE_NAME))
}

pub fn write(folder: &Path, origin: &Origin) -> Result<(), String> {
    storage::write(&folder.join(FILE_NAME), origin).map_err(|problem| problem.to_string())
}
