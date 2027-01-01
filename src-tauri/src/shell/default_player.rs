//! Offers this program to Windows as one that opens films.
//!
//! Windows lets only the person say which program opens a kind of file: their choice is sealed.
//! So the program tells Windows what it can open and shows the page where the choice is made.

use std::path::Path;

use serde::Serialize;
use windows::core::{HSTRING, PWSTR};
use windows::Win32::UI::Shell::{
    AssocQueryStringW, SHChangeNotify, ASSOCF_NONE, ASSOCSTR, ASSOCSTR_APPID, ASSOCSTR_PROGID,
    SHCNE_ASSOCCHANGED, SHCNF_IDLIST,
};
use windows_registry::CURRENT_USER;

use crate::configuration::shipped;
use crate::shell::store_package;

/// What `src-tauri/installer/hooks.nsh` takes away again when the program is removed.
const NAME: &str = "Longtake";
const FILM: &str = "Longtake.Film";
const CAPABILITIES: &str = r"Software\Longtake\Capabilities";
const REGISTERED: &str = r"Software\RegisteredApplications";
const CLASSES: &str = r"Software\Classes";
const CHOICE_PAGE: &str = "ms-settings:defaultapps?registeredAppUser=Longtake";
/// The same page for the copy from the Microsoft Store, whose package names the kinds of film.
const PACKAGE_CHOICE_PAGE: &str = "ms-settings:defaultapps?registeredAUMID=";
const LONGEST_NAME: usize = 260;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileKindOwner {
    ending: String,
    is_ours: bool,
}

/// For the kinds of film, whether a press on one opens this program now.
#[tauri::command]
pub fn default_player_read() -> Vec<FileKindOwner> {
    let (kind, ours) = match store_package::application() {
        Some(application) => (ASSOCSTR_APPID, application),
        None => (ASSOCSTR_PROGID, FILM.to_string()),
    };
    let of = |ending: &String| FileKindOwner {
        ending: ending.clone(),
        is_ours: opener(ending, kind).is_some_and(|opener| opener == ours),
    };
    shipped().files.video.iter().map(of).collect()
}

#[tauri::command]
pub fn default_player_offer() -> Result<(), String> {
    if let Some(application) = store_package::application() {
        return show_page(&format!("{PACKAGE_CHOICE_PAGE}{application}"));
    }
    let program = std::env::current_exe().map_err(|problem| problem.to_string())?;
    offer(&program)
}

/// The installer offers the copy that it has just put in, and not itself.
pub fn offer(program: &Path) -> Result<(), String> {
    let endings = shipped().files.video.iter().chain(&shipped().files.audio);
    for Entry { key, name, value } in entries(program, endings) {
        let place = CURRENT_USER.create(key).map_err(|problem| problem.to_string())?;
        place.set_string(name, value).map_err(|problem| problem.to_string())?;
    }
    // SAFETY: with these flags nothing is read through the two pointers.
    unsafe { SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, None, None) };
    show_page(CHOICE_PAGE)
}

fn show_page(page: &str) -> Result<(), String> {
    let explorer = std::process::Command::new("explorer.exe").arg(page).spawn();
    explorer.map(drop).map_err(|problem| problem.to_string())
}

struct Entry {
    key: String,
    name: String,
    value: String,
}

fn entries<'a>(program: &Path, endings: impl Iterator<Item = &'a String>) -> Vec<Entry> {
    let program = program.display();
    let entry = |key: String, name: &str, value: String| Entry { key, name: name.into(), value };
    let film = format!(r"{CLASSES}\{FILM}");
    let capabilities = CAPABILITIES.to_string();
    let mut entries = vec![
        entry(film.clone(), "", NAME.into()),
        entry(format!(r"{film}\DefaultIcon"), "", format!("{program},0")),
        entry(format!(r"{film}\shell\open\command"), "", format!("\"{program}\" \"%1\"")),
        entry(capabilities.clone(), "ApplicationName", NAME.into()),
        entry(capabilities.clone(), "ApplicationDescription", env!("CARGO_PKG_DESCRIPTION").into()),
        entry(capabilities, "ApplicationIcon", format!("{program},0")),
        entry(REGISTERED.into(), NAME, CAPABILITIES.into()),
    ];
    let kinds = format!(r"{CAPABILITIES}\FileAssociations");
    entries.extend(endings.map(|each| entry(kinds.clone(), &format!(".{each}"), FILM.into())));
    entries
}

fn opener(ending: &str, kind: ASSOCSTR) -> Option<String> {
    let mut name = [0u16; LONGEST_NAME];
    let mut length = LONGEST_NAME as u32;
    let ending = HSTRING::from(format!(".{ending}"));
    let place = Some(PWSTR(name.as_mut_ptr()));
    // SAFETY: the place holds as many characters as its length says.
    let answer = unsafe { AssocQueryStringW(ASSOCF_NONE, kind, &ending, None, place, &mut length) };
    let end = (length as usize).saturating_sub(1).min(LONGEST_NAME);
    answer.is_ok().then(|| String::from_utf16_lossy(&name[..end]))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_path_with_spaces_is_opened_whole() {
        let endings = ["mkv".to_string()];
        let entries = entries(Path::new(r"C:\Program Files\Longtake\longtake.exe"), endings.iter());
        let command = entries.iter().find(|each| each.key.ends_with("command")).unwrap();
        assert_eq!(command.value, r#""C:\Program Files\Longtake\longtake.exe" "%1""#);
        assert!(entries.iter().any(|each| each.name == ".mkv" && each.value == FILM));
    }

    #[test]
    fn nothing_but_our_own_keys_is_written() {
        let program = Path::new("longtake.exe");
        for Entry { key, name, .. } in entries(program, shipped().files.video.iter()) {
            let is_own = key.starts_with(r"Software\Longtake\")
                || key.starts_with(r"Software\Classes\Longtake.Film")
                || (key == REGISTERED && name == NAME);
            assert!(is_own, "{key} {name}");
        }
    }

    #[test]
    fn windows_answers_for_a_kind_of_file() {
        let opener = |ending| opener(ending, ASSOCSTR_PROGID);
        assert!(opener("txt").is_some());
        assert!(opener("kind-that-nobody-has").is_none_or(|name| name != FILM));
    }
}
