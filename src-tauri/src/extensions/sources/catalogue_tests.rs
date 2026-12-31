use super::*;
use crate::extensions::manifest::tests::sample;
use crate::storage::test_folder::TestFolder;
use serde_json::json;

const STORE: &str = "https://longtake.phu-space.com/store/";

fn list_with(entries: Value, made_at: &str) -> Vec<u8> {
    let list = json!({ "format": 1, "madeAt": made_at, "moreSources": [], "entries": entries });
    list.to_string().into_bytes()
}

fn packaged(address: &str) -> Value {
    let package = json!({ "address": address, "checksum": "0".repeat(64) });
    json!({ "manifest": sample(), "licence": "MIT", "package": package })
}

#[test]
fn every_entry_is_whole_and_stands_at_one_version() {
    let catalogue = Catalogue::shipped();
    let written: Value = serde_json::from_str(SHIPPED).unwrap();
    assert_eq!(catalogue.entries.len(), written["entries"].as_array().unwrap().len());
    for Entry { manifest, downloads, licence, package, .. } in &catalogue.entries {
        let name = &manifest.identifier;
        assert!(!licence.is_empty(), "{name}");
        let packages = package.iter().map(|each| (&each.address, &each.checksum));
        let all = downloads.iter().map(|each| (&each.address, &each.checksum)).chain(packages);
        for (address, checksum) in all {
            assert!(address.contains(&manifest.version), "{name} would change under us");
            assert_eq!(checksum.len(), 64, "{name}");
        }
    }
    assert!(catalogue.more_sources.iter().all(|place| web::is_known(&place.address)));
}

#[test]
fn the_page_may_show_the_pictures_of_the_store() {
    let rules = include_str!("../../../tauri.conf.json");
    assert_eq!(configuration::shipped().store.address, STORE);
    assert!(rules.contains(&format!("img-src 'self' data: http://picture.localhost {STORE};")));
}

#[test]
fn a_list_leads_nowhere_but_to_the_store() {
    let good = format!("{STORE}packages/example.clock-1.0.0.zip");
    let mut picture = packaged(&good);
    picture["icon"] = "https://example.com/icon.png".into();
    let mut both = packaged(&good);
    let download = json!({ "file": "a", "address": "https://github.com/a/b", "checksum": "0" });
    both["downloads"] = json!([download]);
    let elsewhere = packaged("https://github.com/somebody/package.zip");
    let entries = json!([packaged(&good), elsewhere, picture, both]);
    assert_eq!(Catalogue::read(&list_with(entries, "2027")).unwrap().entries.len(), 1);
}

#[test]
fn what_a_later_store_knows_is_left_out_and_not_the_rest() {
    let address = format!("{STORE}packages/example.clock-1.0.0.zip");
    let mut later = packaged(&address);
    later["manifest"]["permissions"] = json!(["readThoughts"]);
    let list = list_with(json!([later, packaged(&address)]), "2027");
    assert_eq!(Catalogue::read(&list).unwrap().entries.len(), 1);
}

#[test]
fn an_older_list_does_not_take_the_place_of_a_newer_one() {
    let folder = TestFolder::new("catalogue-age");
    let shipped = Catalogue::shipped().made_at;
    for (made_at, expected) in [("2001", shipped.as_str()), ("2999", "2999")] {
        std::fs::write(folder.0.join(KEPT_FILE), list_with(json!([]), made_at)).unwrap();
        assert_eq!(Catalogue::current(&folder.0).made_at, expected);
    }
    // Asked a moment ago: the store is left in peace.
    assert_eq!(Catalogue::renewed(&folder.0).unwrap().made_at, "2999");
}

#[test]
fn another_file_than_the_one_looked_through_is_refused() {
    let folder = TestFolder::new("catalogue");
    let mut download = Download {
        file: "glow.glsl".to_string(),
        address: String::new(),
        checksum: checksum(b"the real one"),
    };
    assert!(download.place(b"another one", &folder.0).is_err());
    assert!(!folder.0.join("glow.glsl").exists());
    download.place(b"the real one", &folder.0).unwrap();
    download.file = "../glow.glsl".to_string();
    assert!(download.place(b"the real one", &folder.0).is_err());
}

#[test]
fn a_package_that_asks_for_more_than_the_list_says_is_refused() {
    let entry = packaged(&format!("{STORE}packages/example.clock-1.0.0.zip"));
    let entry: Entry = serde_json::from_value(entry).unwrap();
    let mut greedy = sample();
    assert!(entry.expect_same(&serde_json::from_value(greedy.clone()).unwrap()).is_ok());
    greedy["permissions"] = json!(["readPlayback", "engine"]);
    assert!(entry.expect_same(&serde_json::from_value(greedy).unwrap()).is_err());
}

/// Asks the network: `cargo test --lib -- --ignored`.
#[test]
#[ignore = "asks the network"]
fn everything_in_the_store_can_be_fetched() {
    let data = TestFolder::new("catalogue-data");
    let catalogue = Catalogue::renewed(&data.0).unwrap();
    assert!(!catalogue.entries.is_empty());
    for entry in &catalogue.entries {
        let folder = TestFolder::new("catalogue-fetch");
        catalogue.fetch(&entry.manifest.identifier, &folder.0).unwrap();
        assert_eq!(Manifest::read(&folder.0).unwrap().files, entry.manifest.files);
    }
}
