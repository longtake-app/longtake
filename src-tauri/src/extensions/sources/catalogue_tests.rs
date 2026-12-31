use super::*;
use crate::storage::test_folder::TestFolder;

#[test]
fn every_entry_is_whole_and_stands_at_one_version() {
    for Entry { manifest, downloads, licence } in &shipped().entries {
        let name = &manifest.identifier;
        let files: Vec<_> = downloads.iter().map(|download| &download.file).collect();
        assert_eq!(files, manifest.files.iter().collect::<Vec<_>>(), "{name}");
        assert!(!licence.is_empty(), "{name}");
        for Download { address, checksum, .. } in downloads {
            assert!(web::is_known(address), "{name}: {address}");
            assert!(address.contains(&manifest.version), "{name} would change under us");
            assert_eq!(checksum.len(), 64, "{name}");
        }
    }
    assert!(shipped().more_sources.iter().all(|place| web::is_known(&place.address)));
}

#[test]
fn another_file_than_the_one_looked_through_is_refused() {
    let folder = TestFolder::new("catalogue");
    let mut download = Download {
        file: "glow.glsl".to_string(),
        address: String::new(),
        checksum: checksum(b"the real one"),
    };
    assert!(place(&download, b"another one", &folder.0).is_err());
    assert!(!folder.0.join("glow.glsl").exists());
    place(&download, b"the real one", &folder.0).unwrap();
    download.file = "../glow.glsl".to_string();
    assert!(place(&download, b"the real one", &folder.0).is_err());
}

/// Asks the network: `cargo test --lib -- --ignored`.
#[test]
#[ignore = "asks the network"]
fn everything_in_the_list_can_be_fetched() {
    for entry in &shipped().entries {
        let folder = TestFolder::new("catalogue-fetch");
        fetch(&entry.manifest.identifier, &folder.0).unwrap();
        assert_eq!(Manifest::read(&folder.0).unwrap().files, entry.manifest.files);
    }
}
