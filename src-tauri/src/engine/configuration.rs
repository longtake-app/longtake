//! The settings of `config/engine.json`, which ships inside the program.

use std::sync::OnceLock;
use std::time::Duration;

use serde::Deserialize;

use super::updates::EngineUpdates;
use crate::configuration::read_laid_over;

const SHIPPED: &str = include_str!("../../../config/engine.json");
/// What is different on this system, in the same form.
#[cfg(windows)]
const OF_THIS_SYSTEM: &str = "{}";
#[cfg(target_os = "macos")]
const OF_THIS_SYSTEM: &str = include_str!("../../../config/engine.mac.json");

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineConfiguration {
    pub updates: EngineUpdates,
    /// Programs with which mpv plays what stands on a website, the preferred one first.
    pub website_readers: Vec<String>,
    pub executable_name: String,
    pub search_folders: Vec<String>,
    pub pipe_prefix: String,
    pub surface_class_name: String,
    pub arguments: Vec<String>,
    pub connect_attempts: u32,
    connect_pause_milliseconds: u64,
    pub surface_attempts: u32,
    surface_pause_milliseconds: u64,
    reply_timeout_milliseconds: u64,
    flush_milliseconds: u64,
    quit_timeout_milliseconds: u64,
    pub observed_properties: Vec<String>,
    pub allowed_commands: Vec<String>,
    pub protected_properties: Vec<String>,
}

impl EngineConfiguration {
    pub fn connect_pause(&self) -> Duration {
        Duration::from_millis(self.connect_pause_milliseconds)
    }

    pub fn surface_pause(&self) -> Duration {
        Duration::from_millis(self.surface_pause_milliseconds)
    }

    pub fn reply_timeout(&self) -> Duration {
        Duration::from_millis(self.reply_timeout_milliseconds)
    }

    pub fn flush_interval(&self) -> Duration {
        Duration::from_millis(self.flush_milliseconds)
    }

    pub fn quit_timeout(&self) -> Duration {
        Duration::from_millis(self.quit_timeout_milliseconds)
    }
}

pub fn shipped() -> &'static EngineConfiguration {
    static CONFIGURATION: OnceLock<EngineConfiguration> = OnceLock::new();
    CONFIGURATION.get_or_init(|| read_laid_over(SHIPPED, OF_THIS_SYSTEM))
}
