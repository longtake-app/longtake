//! The settings of `config/phone.json`, which ships inside the program.

use std::sync::OnceLock;
use std::time::Duration;

use serde::Deserialize;

const SHIPPED: &str = include_str!("../../../config/phone.json");

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhoneConfiguration {
    pub version: u8,
    /// Where the page of the phone lies. The code follows behind it.
    pub address: String,
    offer_seconds: u64,
    pub most_phones: usize,
    pub most_visitors: usize,
    greeting_milliseconds: u64,
    pub longest_word: usize,
    silence_seconds: u64,
    /// Every browser takes a message of this size.
    pub piece_bytes: usize,
    pub words_per_second: f64,
    pub words_at_once: f64,
    pub furthest_seconds: f64,
    pub longest_step_seconds: f64,
    pub longest_delay_seconds: f64,
}

impl PhoneConfiguration {
    pub fn offer(&self) -> Duration {
        Duration::from_secs(self.offer_seconds)
    }

    pub fn greeting(&self) -> Duration {
        Duration::from_millis(self.greeting_milliseconds)
    }

    pub fn silence(&self) -> Duration {
        Duration::from_secs(self.silence_seconds)
    }
}

pub fn shipped() -> &'static PhoneConfiguration {
    static CONFIGURATION: OnceLock<PhoneConfiguration> = OnceLock::new();
    CONFIGURATION.get_or_init(|| serde_json::from_str(SHIPPED).expect("config/phone.json is valid"))
}
