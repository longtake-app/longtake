//! Makes this program the one that opens films. `bundle.fileAssociations` says in the bundle what
//! it can open, which a Mac wants to know before.

use objc2::rc::Retained;
use objc2_app_kit::NSWorkspace;
use objc2_foundation::{NSBundle, NSString, NSURL};
use objc2_uniform_type_identifiers::UTType;
use serde::Serialize;

use crate::configuration::shipped;

const BUNDLE: &str = "app";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileKindOwner {
    ending: String,
    is_ours: bool,
}

/// For the kinds of film, whether a press on one opens this program now.
#[tauri::command]
pub fn default_player_read() -> Vec<FileKindOwner> {
    let ours = bundle().and_then(|bundle| bundle.path());
    let of = |ending: &String| {
        let opener = kind(ending).and_then(|kind| {
            NSWorkspace::sharedWorkspace().URLForApplicationToOpenContentType(&kind)?.path()
        });
        FileKindOwner { ending: ending.clone(), is_ours: ours.is_some() && opener == ours }
    };
    shipped().files.video.iter().map(of).collect()
}

/// macOS may ask the person for some kinds of file.
#[tauri::command]
pub fn default_player_offer() -> Result<(), String> {
    let bundle = bundle().ok_or("only the built app can open films from the Finder")?;
    let workspace = NSWorkspace::sharedWorkspace();
    for kind in shipped().files.video.iter().filter_map(|ending| kind(ending)) {
        workspace
            .setDefaultApplicationAtURL_toOpenContentType_completionHandler(&bundle, &kind, None);
    }
    Ok(())
}

/// None for a program that was started without one, as `tauri dev` does.
fn bundle() -> Option<Retained<NSURL>> {
    let bundle = NSBundle::mainBundle().bundleURL();
    let ending = bundle.pathExtension()?;
    (ending.to_string() == BUNDLE).then_some(bundle)
}

fn kind(ending: &str) -> Option<Retained<UTType>> {
    UTType::typeWithFilenameExtension(&NSString::from_str(ending))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_mac_knows_the_kinds_of_film_and_who_opens_them() {
        assert!(kind("mp4").is_some());
        let owners = default_player_read();
        assert_eq!(owners.len(), shipped().files.video.len());
        assert!(owners.iter().all(|owner| !owner.is_ours), "a test is no bundle");
    }
}
