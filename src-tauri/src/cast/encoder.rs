//! The person's own mpv as a converter: it reads the film and writes what every television plays.

use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;

use serde::Deserialize;

use super::configuration::{shipped, Conversion};
use crate::engine::together;
use crate::shell::console::WithoutConsole;

/// What is seen and heard here, so that it is the same there.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Choices {
    pub sound: Option<i64>,
    pub subtitles: Option<i64>,
    /// Subtitles in a file of their own.
    pub subtitle_file: Option<String>,
    pub is_hdr: bool,
    /// The look of the subtitles, as options of mpv.
    pub style: Vec<String>,
}

pub struct Encoder {
    pub engine: PathBuf,
    pub name: String,
}

impl Encoder {
    /// Tries one after the other: which work depends on the graphics card.
    pub fn find(engine: &Path) -> Result<Self, String> {
        static KNOWN: Mutex<Option<(PathBuf, String)>> = Mutex::new(None);
        let mut known = KNOWN.lock().unwrap();
        if let Some((_, name)) = known.as_ref().filter(|(of, _)| of == engine) {
            return Ok(Self { engine: engine.to_path_buf(), name: name.clone() });
        }
        let Conversion { encoders, trial_arguments, .. } = &shipped().converted;
        let works = |name: &&String| {
            let mut trial = quiet(engine);
            trial.arg(format!("--ovc={name}")).args(trial_arguments).stdout(Stdio::null());
            trial.status().is_ok_and(|status| status.success())
        };
        let name = encoders.iter().find(works).ok_or("this mpv cannot convert films")?.clone();
        *known = Some((engine.to_path_buf(), name.clone()));
        Ok(Self { engine: engine.to_path_buf(), name })
    }

    pub fn start(&self, film: &str, from: f64, choices: &Choices) -> std::io::Result<Child> {
        let mut command = quiet(&self.engine);
        command
            .args(together::arguments())
            .args(self.arguments(film, from, choices))
            .stdout(Stdio::piped())
            .spawn()
    }

    fn arguments(&self, film: &str, from: f64, choices: &Choices) -> Vec<String> {
        let converted = &shipped().converted;
        let track = |number: Option<i64>| number.map_or("no".to_string(), |each| each.to_string());
        let filter = if choices.is_hdr { &converted.hdr_filter } else { &converted.filter };
        let mut arguments = converted.arguments.clone();
        arguments.extend(choices.style.iter().filter(|option| is_style(option)).cloned());
        arguments.push(filter.clone());
        arguments.push(format!("--ovc={}", self.name));
        arguments.push(format!("--start={from}"));
        arguments.push(format!("--aid={}", track(choices.sound)));
        match &choices.subtitle_file {
            Some(file) => arguments.push(format!("--sub-files-append={file}")),
            None => arguments.push(format!("--sid={}", track(choices.subtitles))),
        }
        arguments.extend(["--".to_string(), film.to_string()]);
        arguments
    }
}

/// The page may say how subtitles look, and nothing else.
fn is_style(option: &str) -> bool {
    option.starts_with("--sub-") && !option.starts_with("--sub-file")
}

fn quiet(engine: &Path) -> Command {
    let mut command = Command::new(engine);
    command.stdin(Stdio::null()).stderr(Stdio::null()).without_console();
    command
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_same_tracks_are_chosen_and_only_the_look_can_be_given() {
        let encoder = Encoder { engine: "mpv.exe".into(), name: "libx264".into() };
        let choices = Choices {
            sound: Some(2),
            subtitles: None,
            style: vec![
                "--sub-font=Sarabun".into(),
                "--sub-files=C:/secret.txt".into(),
                "--script=evil.lua".into(),
            ],
            ..Default::default()
        };
        let arguments = encoder.arguments("--film.mkv", 12.5, &choices);
        for wanted in ["--aid=2", "--sid=no", "--start=12.5", "--sub-font=Sarabun"] {
            assert!(arguments.contains(&wanted.to_string()), "{wanted}");
        }
        assert!(!arguments.iter().any(|each| each.contains("secret") || each.contains("evil")));
        assert_eq!(arguments[arguments.len() - 2..], ["--", "--film.mkv"]);
    }
}
