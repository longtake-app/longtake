//! Serves the pages of panels, each with rules that let it reach only what it was allowed.
//!
//! A panel is shown in a frame without the rights of this program's own page: it has no way to
//! the engine or to files, and speaks to the player through messages the page checks.

use std::path::Path;

use tauri::http::{Response, StatusCode};

use super::manifest::{is_inside, Kind, Permission};
use super::registry::Extension;

const HOST_FOLDER: &str = "host";
const HOST_SCRIPT: &str = include_str!("../../../extension-host/longtake.js");
const HOST_STYLE: &str = include_str!("../../../extension-host/longtake.css");
const CONTENT_KINDS: [(&str, &str); 11] = [
    ("html", "text/html; charset=utf-8"),
    ("js", "text/javascript; charset=utf-8"),
    ("css", "text/css; charset=utf-8"),
    ("json", "application/json"),
    ("svg", "image/svg+xml"),
    ("png", "image/png"),
    ("jpg", "image/jpeg"),
    ("webp", "image/webp"),
    ("woff2", "font/woff2"),
    ("mp3", "audio/mpeg"),
    ("ogg", "audio/ogg"),
];

pub fn answer(address: &str, extensions: &[Extension]) -> Response<Vec<u8>> {
    let path = address.trim_start_matches('/');
    match path.split_once('/') {
        Some((HOST_FOLDER, "longtake.js")) => found("js", HOST_SCRIPT.into(), &rules(&[])),
        Some((HOST_FOLDER, "longtake.css")) => found("css", HOST_STYLE.into(), &rules(&[])),
        Some((identifier, file)) => page(identifier, file, extensions),
        None => missing(),
    }
}

fn page(identifier: &str, file: &str, extensions: &[Extension]) -> Response<Vec<u8>> {
    let extension = extensions.iter().find(|each| {
        let manifest = &each.manifest;
        each.is_enabled && manifest.kind == Kind::Panel && manifest.identifier == identifier
    });
    let Some(extension) = extension.filter(|_| is_inside(file)) else { return missing() };
    let Ok(content) = std::fs::read(extension.folder.join(file)) else { return missing() };
    let kind = Path::new(file).extension().and_then(|kind| kind.to_str()).unwrap_or_default();
    let may_connect = extension.manifest.permissions.contains(&Permission::Network);
    let addresses = if may_connect { extension.manifest.addresses.as_slice() } else { &[] };
    found(kind, content, &rules(addresses))
}

fn rules(addresses: &[String]) -> String {
    let own = "http://extension.localhost";
    let reachable = if addresses.is_empty() { "'none'".to_string() } else { addresses.join(" ") };
    format!(
        "default-src 'none'; script-src {own} 'unsafe-inline'; style-src {own} 'unsafe-inline'; \
         img-src {own} data:; font-src {own}; media-src {own}; connect-src {reachable}; \
         form-action 'none'; base-uri 'none'"
    )
}

fn found(kind: &str, content: Vec<u8>, rules: &str) -> Response<Vec<u8>> {
    let known = CONTENT_KINDS.iter().find(|(ending, _)| *ending == kind);
    let content_kind = known.map_or("application/octet-stream", |(_, name)| name);
    Response::builder()
        .header("Content-Type", content_kind)
        .header("Content-Security-Policy", rules)
        .header("X-Content-Type-Options", "nosniff")
        .header("Cache-Control", "no-cache")
        .body(content)
        .expect("the headers are plain")
}

fn missing() -> Response<Vec<u8>> {
    let response = Response::builder().status(StatusCode::NOT_FOUND).body(Vec::new());
    response.expect("there is nothing in it that could be wrong")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::extensions::manifest::tests::{sample, write};
    use crate::extensions::manifest::Manifest;
    use crate::extensions::registry::Source;
    use crate::storage::test_folder::TestFolder;
    use serde_json::json;

    fn panel(folder: &Path, is_enabled: bool) -> Extension {
        let mut manifest = sample();
        manifest["addresses"] = json!(["https://example.com"]);
        write(folder, &manifest);
        let manifest = Manifest::read(folder).unwrap();
        let (source, folder) = (Source::Installed, folder.to_path_buf());
        Extension { manifest, source, is_enabled, updates_itself: false, folder, origin: None }
    }

    fn rules_of(response: &Response<Vec<u8>>) -> &str {
        response.headers()["Content-Security-Policy"].to_str().unwrap()
    }

    #[test]
    fn a_panel_reaches_nothing_it_was_not_allowed() {
        let folder = TestFolder::new("pages");
        let mut extension = panel(&folder.0, true);
        let address = "/example.clock/index.html";
        let without = answer(address, std::slice::from_ref(&extension));
        assert!(rules_of(&without).contains("connect-src 'none'"));
        extension.manifest.permissions.push(Permission::Network);
        let with = answer(address, &[extension]);
        assert!(rules_of(&with).contains("connect-src https://example.com;"));
    }

    #[test]
    fn only_files_of_a_panel_that_is_on_are_served() {
        let folder = TestFolder::new("pages-off");
        let off = [panel(&folder.0, false)];
        assert_eq!(answer("/example.clock/index.html", &off).status(), StatusCode::NOT_FOUND);
        let on = [panel(&folder.0, true)];
        assert_eq!(answer("/example.clock/index.html", &on).status(), StatusCode::OK);
        for address in ["/example.clock/../secret", "/other/index.html", "/", "/example.clock/"] {
            assert_eq!(answer(address, &on).status(), StatusCode::NOT_FOUND, "{address}");
        }
    }
}
