//! The settings of `config/setup.json`.

use std::collections::BTreeMap;
use std::sync::OnceLock;
use std::time::Duration;

use serde::Deserialize;

const SHIPPED: &str = include_str!("../../../config/setup.json");

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupConfiguration {
    pub window: WindowSize,
    pub program_folder: String,
    pub program: String,
    pub uninstaller: String,
    pub shortcut: String,
    /// Everything the installer puts into its folder. Nothing else there is ever touched.
    pub parts: Vec<String>,
    pub registry: RegistryPlaces,
    pub installer: InstallerArguments,
    pub needed_bytes: u64,
    pub engine: EnginePackage,
}

#[derive(Debug, Deserialize)]
pub struct WindowSize {
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Deserialize)]
pub struct RegistryPlaces {
    pub entry: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallerArguments {
    pub quiet: String,
    pub update: String,
    pub folder: String,
    pub remove_data: String,
    longest_seconds: u64,
    longest_seconds_for_window: u64,
    look_milliseconds: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnginePackage {
    pub folder: String,
    pub remove_arguments: Vec<String>,
    pub pages: BTreeMap<String, String>,
}

impl InstallerArguments {
    pub fn longest(&self) -> Duration {
        Duration::from_secs(self.longest_seconds)
    }

    pub fn longest_for_window(&self) -> Duration {
        Duration::from_secs(self.longest_seconds_for_window)
    }

    pub fn look_interval(&self) -> Duration {
        Duration::from_millis(self.look_milliseconds)
    }
}

pub fn shipped() -> &'static SetupConfiguration {
    static CONFIGURATION: OnceLock<SetupConfiguration> = OnceLock::new();
    CONFIGURATION.get_or_init(|| {
        serde_json::from_str(SHIPPED).expect("config/setup.json is part of the program")
    })
}
