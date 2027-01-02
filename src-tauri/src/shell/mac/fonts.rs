//! The fonts of this computer. Nobody asks macOS yet, so there is nothing to choose from: see
//! docs/MAC.md.

use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Font {
    name: String,
    /// Every letter of the sample is in it, so none comes from another font.
    can_write: bool,
}

#[tauri::command]
pub async fn fonts_list(_sample: String) -> Result<Vec<Font>, String> {
    Ok(Vec::new())
}
