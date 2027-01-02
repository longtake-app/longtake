//! The settings of `config/cast.json`, which ships inside the program.

use std::sync::OnceLock;
use std::time::Duration;

use serde::Deserialize;

use crate::configuration::read_laid_over;

const SHIPPED: &str = include_str!("../../../config/cast.json");
/// What is different on this system, in the same form.
#[cfg(windows)]
const OF_THIS_SYSTEM: &str = "{}";
#[cfg(target_os = "macos")]
const OF_THIS_SYSTEM: &str = include_str!("../../../config/cast.mac.json");

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CastConfiguration {
    pub service: String,
    search_milliseconds: u64,
    /// The player that every such television has.
    pub application: String,
    listen_milliseconds: u64,
    status_milliseconds: u64,
    heartbeat_milliseconds: u64,
    silence_milliseconds: u64,
    pub converted: Conversion,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Conversion {
    pub kind: String,
    /// The first one that works on this PC is used.
    pub encoders: Vec<String>,
    pub trial_arguments: Vec<String>,
    pub arguments: Vec<String>,
    pub filter: String,
    pub hdr_filter: String,
}

impl CastConfiguration {
    pub fn search(&self) -> Duration {
        Duration::from_millis(self.search_milliseconds)
    }

    pub fn listen(&self) -> Duration {
        Duration::from_millis(self.listen_milliseconds)
    }

    pub fn status(&self) -> Duration {
        Duration::from_millis(self.status_milliseconds)
    }

    pub fn heartbeat(&self) -> Duration {
        Duration::from_millis(self.heartbeat_milliseconds)
    }

    pub fn silence(&self) -> Duration {
        Duration::from_millis(self.silence_milliseconds)
    }
}

pub fn shipped() -> &'static CastConfiguration {
    static CONFIGURATION: OnceLock<CastConfiguration> = OnceLock::new();
    CONFIGURATION.get_or_init(|| read_laid_over(SHIPPED, OF_THIS_SYSTEM))
}
