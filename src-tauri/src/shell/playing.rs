//! Opens films: gathers what the person chose and starts the engine with it.

use std::sync::Mutex;

use serde_json::json;
use tauri::{AppHandle, Emitter, Manager};

use super::places::ProgramPlaces;
use super::window;
use crate::engine::controller::{Controller, Setup};
use crate::engine::opening::Opening;
use crate::engine::{personal_pipe, updates};
use crate::extensions::manifest::Kind;
use crate::extensions::registry;
use crate::settings::Settings;

const STARTING: &str = "engine-starting";
const FAILED: &str = "engine-failed";

/// What was asked for before the page could show it. None once the page is there.
pub struct Waiting(Mutex<Option<Opening>>);

impl Default for Waiting {
    fn default() -> Self {
        Self(Mutex::new(Some(Opening::default())))
    }
}

impl Waiting {
    /// Gives the opening back when nobody has to wait for the page any more.
    fn hold(&self, opening: Opening) -> Option<Opening> {
        match self.0.lock().unwrap().as_mut() {
            Some(waiting) => {
                *waiting = opening;
                None
            }
            None => Some(opening),
        }
    }

    fn release(&self) -> Option<Opening> {
        self.0.lock().unwrap().take()
    }
}

/// From the command line, or from a second start of the program.
pub fn open(app: &AppHandle, opening: Opening) {
    if let Some(opening) = app.state::<Waiting>().hold(opening) {
        play_soon(app, opening);
    }
}

pub fn page_is_ready(app: &AppHandle) {
    if let Some(opening) = app.state::<Waiting>().release() {
        play_soon(app, opening);
    }
}

fn play_soon(app: &AppHandle, opening: Opening) {
    if opening.files.is_empty() {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(problem) = play(&app, opening).await {
            eprintln!("{problem}");
        }
    });
}

pub async fn play(app: &AppHandle, opening: Opening) -> Result<(), String> {
    let _ = app.emit(STARTING, ());
    let (engine, started) = match setup(app) {
        Ok(setup) => {
            let engine = setup.program.clone();
            (Some(engine), app.state::<Controller>().start(app, setup, &opening).await)
        }
        Err(problem) => (None, Err(problem)),
    };
    if let Err(reason) = &started {
        // Only now, because asking costs a moment that nobody should wait for otherwise.
        let too_old = match &engine {
            Some(engine) => updates::too_old(engine).await,
            None => None,
        };
        let (installed, needed) = too_old.unzip();
        let problem = json!({ "reason": reason, "installed": installed, "needed": needed });
        let _ = app.emit(FAILED, problem);
    }
    started
}

/// The same films in another engine, where the last one stood: for choices that only count from
/// the start of mpv.
pub async fn play_again(app: &AppHandle) -> Result<(), String> {
    let controller = app.state::<Controller>();
    let queue = controller.ask(app, &[json!("get_property"), json!("playlist")]).await?;
    let place = controller.ask(app, &[json!("get_property"), json!("playlist-pos")]).await?;
    let entries = queue.as_array().into_iter().flatten();
    let files = entries.filter_map(|entry| entry["filename"].as_str().map(str::to_string));
    let start = place.as_i64().unwrap_or_default().max(0);
    let options = vec![format!("--playlist-start={start}"), "--autocreate-playlist=no".into()];
    play(app, Opening { options, files: files.collect() }).await
}

fn setup(app: &AppHandle) -> Result<Setup, String> {
    let (places, settings) = (app.state::<ProgramPlaces>(), app.state::<Settings>());
    let program = places.engine(&settings).ok_or("mpv was not found")?;
    let personal = places.personal_configuration(&settings);
    let listed = registry::list(&places.extensions(&settings), &settings);
    let extensions = registry::without_ruled(listed, &settings);
    let mut options = options(&settings);
    if !settings.is_on("usesPersonalConfiguration") {
        options.push(format!("--config-dir={}", places.own_engine_configuration().display()));
    }
    let effects = registry::engine_files(&extensions, Kind::Effect);
    options.extend(effects.iter().map(|file| format!("--glsl-shaders-append={file}")));
    Ok(Setup {
        program,
        window: window::handle(app)?,
        scripts: registry::engine_files(&extensions, Kind::Script),
        options,
        personal_pipe: personal.as_deref().and_then(personal_pipe::find),
        remembers: settings.is_on("resumes"),
    })
}

fn options(settings: &Settings) -> Vec<String> {
    let queue = if settings.is_on("fillsQueueFromFolder") { "filter" } else { "no" };
    let resumes = if settings.is_on("resumes") { "yes" } else { "no" };
    let mut options = vec![
        format!("--autocreate-playlist={queue}"),
        "--directory-filter-types=video".to_string(),
        format!("--resume-playback={resumes}"),
    ];
    for (name, option) in [("audioLanguages", "alang"), ("subtitleLanguages", "slang")] {
        let wanted = settings.texts(name);
        options.extend((!wanted.is_empty()).then(|| format!("--{option}={}", wanted.join(","))));
    }
    options.extend(settings.number("volume").map(|volume| format!("--volume={volume}")));
    options
}

pub fn opening_of(files: Vec<String>) -> Opening {
    Opening { options: Vec::new(), files }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_film_waits_for_the_page_and_only_then_plays() {
        let waiting = Waiting::default();
        assert_eq!(waiting.hold(opening_of(vec!["a.mkv".into()])), None);
        assert_eq!(waiting.release(), Some(opening_of(vec!["a.mkv".into()])));
        let later = opening_of(vec!["b.mkv".into()]);
        assert_eq!(waiting.hold(later.clone()), Some(later));
        assert_eq!(waiting.release(), None, "a page that loads again starts nothing");
    }
}
