//! Puts the program in and takes it out again. Whatever goes wrong or is cancelled, this PC is
//! afterwards as it was before.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Instant;

use semver::Version;
use serde::Serialize;

use super::configuration::shipped;
use super::installed::{self, Installed, Standing};
use super::player_engine::{self, Added};
use super::shelter::Shelter;
use super::{place, quiet};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Step {
    Preparing,
    Copying,
    Finishing,
    EngineFetching,
    EngineAdding,
    Undoing,
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Progress {
    pub step: Step,
    /// How far this step is, between 0 and 1.
    pub share: f64,
    pub fetched: u64,
    /// 0 when nobody knows it.
    pub whole: u64,
}

impl Progress {
    pub fn at(step: Step, share: f64) -> Self {
        Self { step, share, fetched: 0, whole: 0 }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "kind", content = "text")]
pub enum Failure {
    /// Longtake is open, and closing it was not allowed.
    Running,
    NotWritable,
    NoRoom,
    Other(String),
}

impl Failure {
    pub fn other(problem: impl ToString) -> Self {
        Self::Other(problem.to_string())
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Outcome {
    Done,
    /// The program is in, but mpv is not.
    WithoutEngine,
    Cancelled,
}

/// How the work talks with the window while it goes on.
pub struct Watch<'a> {
    pub is_cancelled: &'a AtomicBool,
    /// The window has shown the whole way, so nothing can be cancelled any more.
    pub is_kept: &'a AtomicBool,
    pub tell: &'a dyn Fn(Progress),
}

impl Watch<'_> {
    pub fn is_cancelled(&self) -> bool {
        self.is_cancelled.load(Ordering::Acquire)
    }

    /// The files are there sooner than the window shows it, and as long as it offers to cancel,
    /// cancelling has to work.
    fn wait_for_window(&self) {
        let installer = &shipped().installer;
        let began = Instant::now();
        while !self.is_kept.load(Ordering::Acquire) && !self.is_cancelled() {
            if began.elapsed() > installer.longest_for_window() {
                return;
            }
            std::thread::sleep(installer.look_interval());
        }
    }

    pub fn tell(&self, step: Step, share: f64) {
        (self.tell)(Progress::at(step, share));
    }
}

pub struct InstallOrder {
    pub installer: PathBuf,
    pub folder: PathBuf,
    pub ours: Version,
    pub desktop: PathBuf,
    pub wants_shortcut: bool,
    pub wants_engine: bool,
    pub closes_running: bool,
}

pub fn install(order: &InstallOrder, watch: &Watch) -> Result<Outcome, Failure> {
    watch.tell(Step::Preparing, 0.0);
    let before = Installed::find();
    let folder = before.as_ref().map_or(&order.folder, |copy| &copy.folder);
    if !order.closes_running && installed::is_running(folder) {
        return Err(Failure::Running);
    }
    place::prove(folder)?;
    let shelter = match &before {
        Some(copy) => Some(Shelter::take(&copy.folder).map_err(Failure::other)?),
        None => None,
    };
    let shortcut = order.desktop.join(&shipped().shortcut);
    let keeps_shortcut = order.wants_shortcut || shortcut.exists();
    let standing = installed::standing(before.as_ref(), &order.ours);

    let put_in = put_in(order, folder, standing == Standing::Older, watch);
    if let Err(problem) = put_in {
        undo(folder, shelter.as_ref(), watch);
        return Err(problem);
    }
    if !keeps_shortcut {
        let _ = fs::remove_file(&shortcut);
    }
    let engine = if order.wants_engine && !watch.is_cancelled() {
        player_engine::add(watch)
    } else {
        Added::NotAsked
    };
    if !watch.is_cancelled() {
        watch.tell(Step::Finishing, 1.0);
        watch.wait_for_window();
    }
    if watch.is_cancelled() {
        if engine == Added::Done {
            player_engine::remove();
        }
        undo(folder, shelter.as_ref(), watch);
        return Ok(Outcome::Cancelled);
    }
    Ok(if engine == Added::Failed { Outcome::WithoutEngine } else { Outcome::Done })
}

fn put_in(
    order: &InstallOrder,
    folder: &Path,
    is_update: bool,
    watch: &Watch,
) -> Result<(), Failure> {
    let program = folder.join(&shipped().program);
    // This window is the very program that is being put in.
    let whole = std::env::current_exe().and_then(fs::metadata).map_or(0, |facts| facts.len());
    let before = fs::metadata(&program).and_then(|facts| facts.modified()).ok();
    quiet::install(&order.installer, folder, is_update, || {
        let Ok(facts) = fs::metadata(&program) else { return };
        if facts.modified().ok() != before && whole > 0 {
            watch.tell(Step::Copying, (facts.len() as f64 / whole as f64).min(1.0));
        }
    })?;
    watch.tell(Step::Copying, 1.0);
    let is_there = Installed::find().is_some_and(|copy| copy.version == order.ours);
    is_there.then_some(()).ok_or_else(|| Failure::Other("the program is not there".to_string()))
}

fn undo(folder: &Path, shelter: Option<&Shelter>, watch: &Watch) {
    watch.tell(Step::Undoing, 0.0);
    match shelter {
        Some(shelter) => {
            if let Err(problem) = shelter.put_back() {
                eprintln!("the version before could not be put back: {problem}");
            }
        }
        None => {
            let uninstaller = folder.join(&shipped().uninstaller);
            if uninstaller.is_file() {
                let _ = quiet::uninstall(&uninstaller, false, || ());
            }
            place::clear(folder);
        }
    }
    watch.tell(Step::Undoing, 1.0);
}

pub struct UninstallOrder {
    pub uninstaller: PathBuf,
    pub removes_data: bool,
    pub closes_running: bool,
}

pub fn uninstall(order: &UninstallOrder, watch: &Watch) -> Result<Outcome, Failure> {
    watch.tell(Step::Preparing, 0.0);
    let folder = order.uninstaller.parent().unwrap_or(Path::new(""));
    if !order.closes_running && installed::is_running(folder) {
        return Err(Failure::Running);
    }
    let parts = &shipped().parts;
    quiet::uninstall(&order.uninstaller, order.removes_data, || {
        let gone = parts.iter().filter(|part| !folder.join(part).exists()).count();
        watch.tell(Step::Copying, gone as f64 / parts.len() as f64);
    })?;
    watch.tell(Step::Finishing, 1.0);
    Ok(Outcome::Done)
}
