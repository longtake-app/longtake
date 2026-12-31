//! What the page of the installer asks.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};

use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use tauri::{AppHandle, Emitter, Manager, State};

use super::configuration::shipped;
use super::installed::{self, Installed, Standing};
use super::job::Job;
use super::work::{self, Failure, InstallOrder, Outcome, Progress, UninstallOrder, Watch};
use super::{place, player_engine, window};
use crate::settings::Settings;
use crate::shell::default_player;
use crate::shell::places::ProgramPlaces;

const PROGRESS: &str = "setup-progress";

#[derive(Default)]
pub struct Working {
    is_working: AtomicBool,
    is_cancelled: AtomicBool,
    is_kept: AtomicBool,
}

impl Working {
    pub fn is_working(&self) -> bool {
        self.is_working.load(Ordering::Acquire)
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupFacts {
    is_uninstalling: bool,
    standing: Standing,
    version: String,
    installed_version: Option<String>,
    folder: PathBuf,
    /// What was chosen in the program before, or "automatic".
    language: String,
    has_engine: bool,
    can_add_engine: bool,
}

#[tauri::command]
pub async fn setup_facts(
    app: AppHandle,
    job: State<'_, Job>,
    places: State<'_, ProgramPlaces>,
    settings: State<'_, Settings>,
) -> Result<SetupFacts, String> {
    let installed = Installed::find();
    let ours = &app.package_info().version;
    let folder = match (&installed, &*job) {
        (Some(copy), _) => copy.folder.clone(),
        (None, Job::Install { folder, .. }) => folder.clone(),
        (None, Job::Uninstall { uninstaller }) => {
            uninstaller.parent().map(PathBuf::from).unwrap_or_default()
        }
    };
    let possible = tauri::async_runtime::spawn_blocking(player_engine::is_possible);
    Ok(SetupFacts {
        is_uninstalling: matches!(*job, Job::Uninstall { .. }),
        standing: installed::standing(installed.as_ref(), ours),
        version: ours.to_string(),
        installed_version: installed.map(|copy| copy.version.to_string()),
        folder,
        language: settings.text("language").unwrap_or_default(),
        has_engine: places.engine(&settings).is_some(),
        can_add_engine: possible.await.unwrap_or_default(),
    })
}

/// The page is drawn, so the window can be seen.
#[tauri::command]
pub fn setup_ready(app: AppHandle) {
    window::show(&app);
}

#[tauri::command]
pub fn setup_folder(chosen: PathBuf) -> PathBuf {
    place::own_folder(&chosen)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Wishes {
    folder: PathBuf,
    wants_shortcut: bool,
    wants_engine: bool,
    removes_data: bool,
    /// Longtake may be closed if it is open.
    closes_running: bool,
    /// Only what was really chosen here: nothing else is written into the settings.
    language: Option<String>,
    engine_path: Option<String>,
}

#[tauri::command]
pub async fn setup_begin(app: AppHandle, wishes: Wishes) -> Result<Outcome, Failure> {
    let working = app.state::<Working>();
    if working.is_working.swap(true, Ordering::AcqRel) {
        return Err(Failure::other("it is being done already"));
    }
    working.is_cancelled.store(false, Ordering::Release);
    working.is_kept.store(false, Ordering::Release);
    let handle = app.clone();
    let work = tauri::async_runtime::spawn_blocking(move || begin(&handle, wishes));
    let outcome = work.await.map_err(Failure::other).flatten();
    working.is_working.store(false, Ordering::Release);
    outcome
}

fn begin(app: &AppHandle, wishes: Wishes) -> Result<Outcome, Failure> {
    let working = app.state::<Working>();
    let tell = |progress: Progress| {
        let _ = app.emit(PROGRESS, progress);
    };
    let watch =
        Watch { is_cancelled: &working.is_cancelled, is_kept: &working.is_kept, tell: &tell };
    match &*app.state::<Job>() {
        Job::Install { installer, .. } => {
            let order = InstallOrder {
                installer: installer.clone(),
                folder: wishes.folder.clone(),
                ours: app.package_info().version.clone(),
                desktop: app.path().desktop_dir().map_err(Failure::other)?,
                wants_shortcut: wishes.wants_shortcut,
                wants_engine: wishes.wants_engine,
                closes_running: wishes.closes_running,
            };
            let outcome = work::install(&order, &watch)?;
            if outcome != Outcome::Cancelled {
                remember(&app.state::<Settings>(), &wishes);
            }
            Ok(outcome)
        }
        Job::Uninstall { uninstaller } => {
            let order = UninstallOrder {
                uninstaller: uninstaller.clone(),
                removes_data: wishes.removes_data,
                closes_running: wishes.closes_running,
            };
            work::uninstall(&order, &watch)
        }
    }
}

fn remember(settings: &Settings, wishes: &Wishes) {
    let chosen = [("language", &wishes.language), ("enginePath", &wishes.engine_path)];
    let chosen = chosen.into_iter().filter_map(|(name, value)| Some((name, value.as_ref()?)));
    let changes: Map<String, Value> =
        chosen.map(|(name, value)| (name.to_string(), json!(value))).collect();
    if changes.is_empty() {
        return;
    }
    if let Err(problem) = settings.change(changes) {
        eprintln!("the choices could not be written down: {problem}");
    }
}

#[tauri::command]
pub fn setup_cancel(working: State<'_, Working>) {
    working.is_cancelled.store(true, Ordering::Release);
}

/// The window has shown the whole way.
#[tauri::command]
pub fn setup_keep(working: State<'_, Working>) {
    working.is_kept.store(true, Ordering::Release);
}

fn installed_program() -> Result<PathBuf, String> {
    let copy = Installed::find().ok_or("the program is not installed")?;
    Ok(copy.folder.join(&shipped().program))
}

#[tauri::command]
pub fn setup_open_program() -> Result<(), String> {
    let program = std::process::Command::new(installed_program()?).spawn();
    program.map(drop).map_err(|problem| problem.to_string())
}

#[tauri::command]
pub fn setup_offer_default() -> Result<(), String> {
    default_player::offer(&installed_program()?)
}

/// Opens one of the pages of the configuration, and no other.
#[tauri::command]
pub fn setup_open_page(name: &str) -> Result<(), String> {
    let address = shipped().engine.pages.get(name).ok_or("there is no such page")?;
    let explorer = std::process::Command::new("explorer.exe").arg(address).spawn();
    explorer.map(drop).map_err(|problem| problem.to_string())
}
