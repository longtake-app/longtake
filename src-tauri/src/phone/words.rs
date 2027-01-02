//! Everything that a phone can say. What is not listed here, or reaches too far, is not heard.

use serde::{Deserialize, Serialize};

use super::configuration::{shipped, PhoneConfiguration};

/// Chosen from a list, so that no phone can write a text onto the screen.
#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Device {
    Iphone,
    Ipad,
    Android,
    #[default]
    Other,
}

#[derive(Debug, Deserialize, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Word {
    Hello { device: Device },
    Picture { place: Place },
    Order { order: Order },
}

#[derive(Clone, Debug, Deserialize, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Place {
    /// Of the film that plays.
    Moment { seconds: f64 },
    /// Of one in the list that the phone was shown.
    History { identifier: String },
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum Order {
    TogglePlaying,
    SeekTo { seconds: f64 },
    SeekBy { seconds: f64 },
    SetVolume { volume: f64 },
    SetMuted { is_muted: bool },
    PreviousFilm,
    NextFilm,
    Skip,
    ChooseSound { track: u32 },
    ChooseSubtitles { track: Option<u32> },
    SetSubtitleDelay { seconds: f64 },
    SetSubtitleSize { size: f64 },
    SetFullscreen { is_fullscreen: bool },
    PlayQueued { place: u32 },
    PlayAgain { identifier: String },
    LeaveFilm,
}

const LOUDEST: f64 = 100.0;
const LONGEST_IDENTIFIER: usize = 64;
const LARGEST_SIZE: f64 = 200.0;

pub fn read(bytes: &[u8]) -> Option<Word> {
    let word: Word = serde_json::from_slice(bytes).ok()?;
    is_within_reason(&word, shipped()).then_some(word)
}

fn is_within_reason(word: &Word, limits: &PhoneConfiguration) -> bool {
    let is_moment = |seconds: &f64| (0.0..=limits.furthest_seconds).contains(seconds);
    let is_name = |text: &String| {
        let is_plain = text.bytes().all(|byte| byte.is_ascii_alphanumeric());
        is_plain && (1..=LONGEST_IDENTIFIER).contains(&text.len())
    };
    match word {
        Word::Hello { .. } => true,
        Word::Picture { place: Place::Moment { seconds } } => is_moment(seconds),
        Word::Picture { place: Place::History { identifier } } => is_name(identifier),
        Word::Order { order } => match order {
            Order::SeekTo { seconds } => is_moment(seconds),
            Order::SeekBy { seconds } => seconds.abs() <= limits.longest_step_seconds,
            Order::SetSubtitleDelay { seconds } => seconds.abs() <= limits.longest_delay_seconds,
            Order::SetVolume { volume } => (0.0..=LOUDEST).contains(volume),
            Order::SetSubtitleSize { size } => (1.0..=LARGEST_SIZE).contains(size),
            Order::PlayAgain { identifier } => is_name(identifier),
            _ => true,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn order(text: &str) -> Option<Word> {
        read(format!(r#"{{"kind":"order","order":{text}}}"#).as_bytes())
    }

    #[test]
    fn what_is_listed_is_heard() {
        let order = order(r#"{"kind":"setMuted","isMuted":true}"#);
        assert_eq!(order, Some(Word::Order { order: Order::SetMuted { is_muted: true } }));
        let hello = read(br#"{"kind":"hello","device":"iphone"}"#);
        assert_eq!(hello, Some(Word::Hello { device: Device::Iphone }));
        let none =
            super::read(br#"{"kind":"order","order":{"kind":"chooseSubtitles","track":null}}"#);
        assert!(none.is_some());
    }

    #[test]
    fn nothing_else_is() {
        for text in [
            r#"{"kind":"command","command":["run","calc.exe"]}"#,
            r#"{"kind":"playFile","file":"C:\\a.mkv"}"#,
            r#"{"kind":"seekTo","seconds":-1}"#,
            r#"{"kind":"seekTo","seconds":1e99}"#,
            r#"{"kind":"seekTo","seconds":"1"}"#,
            r#"{"kind":"seekTo","seconds":1,"more":1}"#,
            r#"{"kind":"seekBy","seconds":601}"#,
            r#"{"kind":"setVolume","volume":101}"#,
            r#"{"kind":"setSubtitleSize","size":0}"#,
            r#"{"kind":"chooseSound","track":-1}"#,
            r#"{"kind":"playAgain","identifier":"../a"}"#,
            r#"{"kind":"playAgain","identifier":""}"#,
        ] {
            assert_eq!(order(text), None, "{text}");
        }
        assert_eq!(read(br#"{"kind":"hello","device":"<b>mine</b>"}"#), None);
        assert_eq!(read(b"[[[["), None);
    }
}
