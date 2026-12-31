//! The fonts of this PC, and whether each can write a given text.

use serde::Serialize;
use windows::core::{Interface, HSTRING};
use windows::Win32::Graphics::DirectWrite::{
    DWriteCreateFactory, IDWriteFactory, IDWriteFont, IDWriteFontCollection, IDWriteFontFamily,
    DWRITE_FACTORY_TYPE_SHARED, DWRITE_FONT_STRETCH_NORMAL, DWRITE_FONT_STYLE_NORMAL,
    DWRITE_FONT_WEIGHT_NORMAL,
};

const LONGEST_NAME: u32 = 256;
const NAME_LANGUAGE: &str = "en-us";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Font {
    name: String,
    /// Every letter of the sample is in it, so none comes from another font.
    can_write: bool,
}

#[tauri::command]
pub async fn fonts_list(sample: String) -> Result<Vec<Font>, String> {
    let read = move || list(&sample).map_err(|problem| problem.to_string());
    let done = tauri::async_runtime::spawn_blocking(read).await;
    done.map_err(|problem| problem.to_string())?
}

fn list(sample: &str) -> windows::core::Result<Vec<Font>> {
    // SAFETY: plain calls of DirectWrite; every object is counted and let go by its wrapper.
    unsafe {
        let factory: IDWriteFactory = DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED)?;
        let mut collection = None;
        factory.GetSystemFontCollection(&mut collection, false)?;
        let Some(collection): Option<IDWriteFontCollection> = collection else {
            return Ok(Vec::new());
        };
        let families = (0..collection.GetFontFamilyCount())
            .filter_map(|place| collection.GetFontFamily(place).ok());
        let mut fonts: Vec<Font> = families
            .filter_map(|family| {
                let name = name_of(&family).ok()?;
                Some(Font { can_write: can_write(&family, sample).unwrap_or(false), name })
            })
            .collect();
        fonts.sort_by_key(|font| font.name.to_lowercase());
        Ok(fonts)
    }
}

/// SAFETY: the family comes from DirectWrite.
unsafe fn name_of(family: &IDWriteFontFamily) -> windows::core::Result<String> {
    let names = family.GetFamilyNames()?;
    let (mut place, mut is_there) = (0, Default::default());
    names.FindLocaleName(&HSTRING::from(NAME_LANGUAGE), &mut place, &mut is_there)?;
    let place = if is_there.as_bool() { place } else { 0 };
    let mut name = [0u16; LONGEST_NAME as usize];
    names.GetString(place, &mut name)?;
    let end = name.iter().position(|unit| *unit == 0).unwrap_or(name.len());
    Ok(String::from_utf16_lossy(&name[..end]))
}

/// SAFETY: the family comes from DirectWrite.
unsafe fn can_write(family: &IDWriteFontFamily, sample: &str) -> windows::core::Result<bool> {
    let font: IDWriteFont = family
        .GetFirstMatchingFont(
            DWRITE_FONT_WEIGHT_NORMAL,
            DWRITE_FONT_STRETCH_NORMAL,
            DWRITE_FONT_STYLE_NORMAL,
        )?
        .cast()?;
    let mut letters = sample.chars().filter(|letter| !letter.is_whitespace());
    Ok(letters.all(|letter| font.HasCharacter(letter as u32).is_ok_and(|found| found.as_bool())))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_fonts_of_windows_are_found_with_what_they_can_write() {
        let can = |sample: &str, name: &str| {
            let fonts = list(sample).unwrap();
            fonts.iter().find(|font| font.name == name).map(|font| font.can_write)
        };
        assert_eq!(can("Night train", "Consolas"), Some(true));
        assert_eq!(can("\u{0e19}\u{0e49}\u{0e33}", "Consolas"), Some(false));
        assert_eq!(can("a", "A font that nobody has"), None);
    }
}
