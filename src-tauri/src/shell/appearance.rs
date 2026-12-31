//! The colour of the chosen theme, for the moment before the page can draw it.

use serde_json::Value;
use tauri::utils::config::Color;

use crate::settings::Settings;

const THEMES: &str = include_str!("../../../config/themes.json");
const SHIPPED_THEME: &str = "longtake";
const OPAQUE: u8 = 255;

pub fn backdrop(settings: &Settings) -> Color {
    let themes: Value = serde_json::from_str(THEMES).expect("config/themes.json is valid");
    let chosen = settings.text("theme").unwrap_or_default();
    colour_of(&themes, &chosen)
        .or_else(|| colour_of(&themes, SHIPPED_THEME))
        .unwrap_or(Color(0, 0, 0, OPAQUE))
}

fn colour_of(themes: &Value, theme: &str) -> Option<Color> {
    let text = themes.get(theme)?.get("colours")?.get("backdrop")?.as_str()?;
    let digits = u32::from_str_radix(text.strip_prefix('#')?, 16).ok()?;
    let [_, red, green, blue] = digits.to_be_bytes();
    Some(Color(red, green, blue, OPAQUE))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_folder::TestFolder;
    use serde_json::json;

    #[test]
    fn the_window_begins_in_the_colour_of_the_theme() {
        let folder = TestFolder::new("appearance");
        let settings = Settings::open(&folder.0);
        assert_eq!(backdrop(&settings), Color(0x0c, 0x0b, 0x0f, OPAQUE));
        let paper = json!({ "theme": "paper" }).as_object().unwrap().clone();
        settings.change(paper).unwrap();
        assert_eq!(backdrop(&settings), Color(0xf4, 0xef, 0xe6, OPAQUE));
        let gone = json!({ "theme": "one that was taken away" }).as_object().unwrap().clone();
        settings.change(gone).unwrap();
        assert_eq!(backdrop(&settings), Color(0x0c, 0x0b, 0x0f, OPAQUE));
    }
}
