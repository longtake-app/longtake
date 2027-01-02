//! The fonts of this computer, and whether each can write a given text.

use std::ptr::{null, NonNull};

use objc2_core_foundation::{CFArray, CFRetained, CFString};
use objc2_core_text::{CTFont, CTFontManagerCopyAvailableFontFamilyNames};
use serde::Serialize;

/// Fonts of the system itself, which nobody can choose.
const HIDDEN: char = '.';
/// Nothing is drawn with it.
const ANY_SIZE: f64 = 12.0;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Font {
    name: String,
    /// Every letter of the sample is in it, so none comes from another font.
    can_write: bool,
}

#[tauri::command]
pub async fn fonts_list(sample: String) -> Result<Vec<Font>, String> {
    let done = tauri::async_runtime::spawn_blocking(move || list(&sample)).await;
    done.map_err(|problem| problem.to_string())
}

fn list(sample: &str) -> Vec<Font> {
    let letters = sample.split_whitespace().collect::<String>();
    let letters: Vec<u16> = letters.encode_utf16().collect();
    // SAFETY: CoreText says that the list holds texts.
    let names: CFRetained<CFArray<CFString>> =
        unsafe { CFRetained::cast_unchecked(CTFontManagerCopyAvailableFontFamilyNames()) };
    let shown = names.iter().filter(|name| !name.to_string().starts_with(HIDDEN));
    let mut fonts: Vec<Font> = shown
        .map(|name| Font { can_write: can_write(&name, &letters), name: name.to_string() })
        .collect();
    fonts.sort_by_key(|font| font.name.to_lowercase());
    fonts
}

fn can_write(name: &CFString, letters: &[u16]) -> bool {
    let mut signs = vec![0; letters.len()];
    let first = NonNull::from(letters).cast();
    let place = NonNull::from(signs.as_mut_slice()).cast();
    // SAFETY: both lists are as long as is said, and CoreText only reads the first.
    unsafe {
        let font = CTFont::with_name(name, ANY_SIZE, null());
        font.glyphs_for_characters(first, place, letters.len() as isize)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_fonts_of_a_mac_are_found_with_what_they_can_write() {
        let can = |sample: &str, name: &str| {
            let fonts = list(sample);
            fonts.iter().find(|font| font.name == name).map(|font| font.can_write)
        };
        assert_eq!(can("Night train", "Menlo"), Some(true));
        assert_eq!(can("\u{0e19}\u{0e49}\u{0e33}", "Menlo"), Some(false));
        assert_eq!(can("a", "A font that nobody has"), None);
    }
}
