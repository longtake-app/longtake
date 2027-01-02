//! The settings of `config/application.json`, which ships inside the program.

use std::sync::OnceLock;
use std::time::Duration;

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::extensions::sources::adoption::AdoptionConfiguration;
use crate::extensions::sources::catalogue::StoreConfiguration;
use crate::extensions::sources::web::WebConfiguration;

const SHIPPED: &str = include_str!("../../config/application.json");

#[derive(Debug, Deserialize)]
pub struct ApplicationConfiguration {
    pub window: WindowConfiguration,
    pub screen: ScreenConfiguration,
    pub history: HistoryConfiguration,
    pub preview: PreviewConfiguration,
    pub files: FileKinds,
    pub web: WebConfiguration,
    pub store: StoreConfiguration,
    pub adoption: AdoptionConfiguration,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowConfiguration {
    pub width: f64,
    pub height: f64,
    pub minimum_width: f64,
    pub minimum_height: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenConfiguration {
    look_milliseconds: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryConfiguration {
    pub entries: usize,
    save_every_seconds: u64,
    pub shortest_seconds: f64,
    pub watched_share: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewConfiguration {
    pub width: u32,
    pub quality: u32,
    wait_milliseconds: u64,
    rest_milliseconds: u64,
    pub kept_pictures: usize,
    pub step_seconds: f64,
    pub arguments: Vec<String>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct FileKinds {
    pub video: Vec<String>,
    pub audio: Vec<String>,
    pub subtitles: Vec<String>,
}

impl ScreenConfiguration {
    pub fn look_interval(&self) -> Duration {
        Duration::from_millis(self.look_milliseconds)
    }
}

impl HistoryConfiguration {
    pub fn save_interval(&self) -> Duration {
        Duration::from_secs(self.save_every_seconds)
    }
}

impl PreviewConfiguration {
    pub fn wait(&self) -> Duration {
        Duration::from_millis(self.wait_milliseconds)
    }

    pub fn rest(&self) -> Duration {
        Duration::from_millis(self.rest_milliseconds)
    }
}

pub fn shipped() -> &'static ApplicationConfiguration {
    static CONFIGURATION: OnceLock<ApplicationConfiguration> = OnceLock::new();
    CONFIGURATION
        .get_or_init(|| serde_json::from_str(SHIPPED).expect("config/application.json is valid"))
}

/// A file of `config/` with what is different on this system laid over it, in the same form.
pub fn read_laid_over<Form: DeserializeOwned>(shipped: &str, of_this_system: &str) -> Form {
    let read = |text| serde_json::from_str::<Value>(text).expect("a file of config/ is valid");
    let mut whole = read(shipped);
    lay_over(&mut whole, read(of_this_system));
    serde_json::from_value(whole).expect("a file of config/ is whole")
}

/// Names within names are kept; everything else is replaced.
fn lay_over(below: &mut Value, above: Value) {
    match (below, above) {
        (Value::Object(below), Value::Object(above)) => {
            for (name, value) in above {
                lay_over(below.entry(name).or_insert(Value::Null), value);
            }
        }
        (below, above) => *below = above,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn a_system_changes_only_what_it_names() {
        let mut whole = json!({ "updates": { "package": "one", "version": 1 }, "list": [1, 2] });
        lay_over(&mut whole, json!({ "updates": { "package": "two" }, "list": [3] }));
        assert_eq!(whole, json!({ "updates": { "package": "two", "version": 1 }, "list": [3] }));
    }
}
