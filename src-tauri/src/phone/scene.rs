//! What a phone is shown. Written out here field by field, so that nothing else of the PC can get
//! onto a phone by mistake: no path, no folder, no setting.

use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Scene {
    language: String,
    theme: String,
    accent: String,
    skip_seconds: f64,
    volume: f64,
    is_muted: bool,
    is_fullscreen: bool,
    film: Option<Film>,
    history: Vec<Left>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Film {
    title: String,
    position: f64,
    duration: f64,
    speed: f64,
    is_paused: bool,
    is_waiting: bool,
    /// The name of the part that can be skipped now.
    skippable: Option<String>,
    has_previous: bool,
    has_next: bool,
    sounds: Vec<Choice>,
    subtitles: Vec<Choice>,
    subtitle_delay: f64,
    subtitle_size: Option<f64>,
    queue: Vec<Queued>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Choice {
    track: u32,
    name: String,
    details: String,
    is_chosen: bool,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Queued {
    place: u32,
    title: String,
    is_current: bool,
}

/// A film that can be gone on with.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Left {
    identifier: String,
    title: String,
    position: f64,
    duration: f64,
    is_watched: bool,
}

impl Scene {
    pub fn lists(&self, identifier: &str) -> bool {
        self.history.iter().any(|each| each.identifier == identifier)
    }

    pub fn has_film(&self) -> bool {
        self.film.is_some()
    }
}
