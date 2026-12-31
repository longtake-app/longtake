//! What a panel remembers. Each has a file of its own and sees no other's.

use std::path::Path;

use serde_json::{Map, Value};

use super::manifest::is_identifier;
use crate::storage;

const LARGEST_CHARACTERS: usize = 1024 * 1024;

pub fn read(folder: &Path, identifier: &str) -> Result<Map<String, Value>, String> {
    Ok(storage::read(&file(folder, identifier)?).unwrap_or_default())
}

pub fn write(folder: &Path, identifier: &str, content: &Map<String, Value>) -> Result<(), String> {
    let file = file(folder, identifier)?;
    let size = serde_json::to_string(content).map_or(usize::MAX, |text| text.len());
    if size > LARGEST_CHARACTERS {
        return Err("that is more than an extension may remember".to_string());
    }
    storage::write(&file, content).map_err(|problem| problem.to_string())
}

fn file(folder: &Path, identifier: &str) -> Result<std::path::PathBuf, String> {
    if !is_identifier(identifier) {
        return Err(format!("\"{identifier}\" is not an extension"));
    }
    Ok(folder.join(format!("{identifier}.json")))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;
    use serde_json::json;

    #[test]
    fn each_sees_only_its_own() {
        let folder = TestFolder::new("store");
        let marks = json!({ "marks": [1, 2] }).as_object().unwrap().clone();
        write(&folder.0, "example.one", &marks).unwrap();
        assert_eq!(read(&folder.0, "example.one").unwrap(), marks);
        assert!(read(&folder.0, "example.two").unwrap().is_empty());
        assert!(read(&folder.0, "../settings").is_err());
    }
}
