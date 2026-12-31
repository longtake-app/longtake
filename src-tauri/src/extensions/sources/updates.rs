//! Which of the installed extensions are to be had in a newer version.

use std::collections::BTreeMap;

use serde::Serialize;

use super::catalogue::Catalogue;
use super::github::{Repository, Revision};
use super::origin::Origin;
use crate::extensions::registry::Extension;

#[derive(Debug, Default, PartialEq, Eq, Serialize)]
pub struct Updates {
    /// The version that is to be had, by the identifier of the extension.
    versions: BTreeMap<String, String>,
    /// Those that could not be asked for, and why.
    problems: BTreeMap<String, String>,
}

pub fn find(
    extensions: &[Extension],
    catalogue: &Catalogue,
    latest: impl Fn(&Repository) -> Result<Revision, String>,
) -> Updates {
    let mut updates = Updates::default();
    for extension in extensions {
        let identifier = extension.manifest.identifier.clone();
        let newer = match &extension.origin {
            None => continue,
            Some(Origin::Catalogue { identifier }) => {
                let listed = catalogue.find(identifier).map(|entry| &entry.manifest.version);
                Ok(listed.filter(|version| **version != extension.manifest.version).cloned())
            }
            Some(Origin::GitHub { repository, revision, .. }) => Repository::read(repository)
                .and_then(|repository| latest(&repository))
                .map(|found| (found.name != *revision).then_some(found.shown)),
        };
        match newer {
            Ok(Some(version)) => drop(updates.versions.insert(identifier, version)),
            Ok(None) => {}
            Err(problem) => drop(updates.problems.insert(identifier, problem)),
        }
    }
    updates
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::extensions::manifest::tests::sample;
    use crate::extensions::registry::Source;
    use crate::extensions::sources::catalogue::shipped;

    fn installed(identifier: &str, version: &str, origin: Option<Origin>) -> Extension {
        let mut manifest = sample();
        manifest["identifier"] = identifier.into();
        manifest["version"] = version.into();
        Extension {
            manifest: serde_json::from_value(manifest).unwrap(),
            source: Source::Installed,
            is_enabled: true,
            updates_itself: false,
            folder: "folder".into(),
            origin,
        }
    }

    fn from_github(repository: &str) -> Option<Origin> {
        let (repository, revision) = (repository.to_string(), "v1".to_string());
        Some(Origin::GitHub { repository, revision, file: None })
    }

    #[test]
    fn only_what_changed_is_offered() {
        let listed = &shipped().entries[0].manifest;
        let of_the_list = Some(Origin::Catalogue { identifier: listed.identifier.clone() });
        let extensions = [
            installed("own", "1", None),
            installed("listed.old", "0.0.1", of_the_list.clone()),
            installed("listed.new", &listed.version, of_the_list),
            installed("github.old", "v1", from_github("one/moved")),
            installed("github.new", "v1", from_github("one/still")),
            installed("github.gone", "v1", from_github("one/gone")),
        ];
        let updates = find(&extensions, shipped(), |repository| match repository.name.as_str() {
            "moved" => Ok(Revision { name: "v2".into(), shown: "v2".into() }),
            "still" => Ok(Revision { name: "v1".into(), shown: "v1".into() }),
            _ => Err("gone".to_string()),
        });
        let expected = [("github.old", "v2"), ("listed.old", listed.version.as_str())];
        assert_eq!(updates.versions, expected.map(|(a, b)| (a.into(), b.into())).into());
        assert_eq!(updates.problems.keys().collect::<Vec<_>>(), ["github.gone"]);
    }
}
