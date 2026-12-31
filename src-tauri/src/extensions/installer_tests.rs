use std::io::Write;

use zip::write::SimpleFileOptions;
use zip::ZipWriter;

use super::*;
use crate::extensions::manifest::tests::{sample, write};
use crate::storage::test_folder::TestFolder;

fn pack(file: &Path, entries: &[(&str, &str)]) {
    let mut writer = ZipWriter::new(fs::File::create(file).unwrap());
    for (name, content) in entries {
        writer.start_file(*name, SimpleFileOptions::default()).unwrap();
        writer.write_all(content.as_bytes()).unwrap();
    }
    writer.finish().unwrap();
}

#[test]
fn a_folder_is_put_in_and_taken_out_again() {
    let folder = TestFolder::new("install");
    let (source, installed) = (folder.0.join("source"), folder.0.join("installed"));
    write(&source, &sample());
    install(&source, &installed).unwrap();
    assert!(installed.join("example.clock/index.html").is_file());
    assert!(source.join("index.html").is_file(), "the person's own copy stays");
    remove("example.clock", &installed).unwrap();
    assert_eq!(fs::read_dir(&installed).unwrap().count(), 0);
}

#[test]
fn a_packed_one_may_lie_a_folder_deeper() {
    let folder = TestFolder::new("install-packed");
    let (packed, installed) = (folder.0.join("clock.zip"), folder.0.join("installed"));
    let manifest = sample().to_string();
    pack(&packed, &[("clock/extension.json", &manifest), ("clock/index.html", "hello")]);
    assert_eq!(inspect(&packed, &folder.0).unwrap().identifier, "example.clock");
    install(&packed, &installed).unwrap();
    let left: Vec<_> = fs::read_dir(&installed).unwrap().flatten().collect();
    assert_eq!(left.len(), 1, "nothing of the unpacking stays: {left:?}");
}

#[test]
fn a_packed_file_cannot_write_elsewhere() {
    let folder = TestFolder::new("install-escape");
    let packed = folder.0.join("bad.zip");
    pack(&packed, &[("../outside.txt", "gotcha")]);
    assert!(install(&packed, &folder.0.join("installed")).is_err());
    assert!(!folder.0.join("outside.txt").exists());
}

#[test]
fn only_an_extension_can_be_taken_out() {
    let folder = TestFolder::new("install-remove");
    fs::create_dir_all(folder.0.join("films")).unwrap();
    for identifier in ["films", "..", ".", ""] {
        assert!(remove(identifier, &folder.0).is_err(), "{identifier}");
    }
    assert!(folder.0.join("films").exists());
}
