//! Whether there is a newer mpv, and putting it in with the package manager of Windows.

use std::path::{Path, PathBuf};
use std::process::Stdio;

use serde::{Deserialize, Serialize};
use tokio::process::Command;

use super::configuration::shipped;
use super::locate;
use crate::extensions::sources::web;
use crate::shell::console::WithoutConsole;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineUpdates {
    latest_release: String,
    needed_version: String,
    package_manager: String,
    package: String,
    find_arguments: Vec<String>,
    add_arguments: Vec<String>,
    install_arguments: Vec<String>,
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineUpdate {
    installed: String,
    newest: String,
    is_newer: bool,
    /// The package manager put it in, so it can also renew it.
    can_install: bool,
}

async fn version_of(engine: &Path) -> Result<Version, String> {
    let answer = Command::new(engine).arg("--version").without_console().output();
    let answer = answer.await.map_err(|problem| problem.to_string())?;
    let text = String::from_utf8_lossy(&answer.stdout).into_owned();
    Version::read(&text).ok_or_else(|| "mpv does not say which version it is".to_string())
}

/// Nothing when mpv does not answer.
pub async fn installed(engine: &Path) -> Option<String> {
    version_of(engine).await.ok().map(|version| version.to_string())
}

/// The version that is there and the one that is needed, when it is too old for this window.
pub async fn too_old(engine: &Path) -> Option<(String, String)> {
    let needed = Version::read(&shipped().updates.needed_version)?;
    let installed = version_of(engine).await.ok()?;
    (installed < needed).then(|| (installed.to_string(), needed.to_string()))
}

pub async fn look(engine: &Path) -> Result<EngineUpdate, String> {
    let updates = &shipped().updates;
    let installed = version_of(engine).await?;
    let address = &updates.latest_release;
    let release = tauri::async_runtime::spawn_blocking(move || web::fetch(address)).await;
    let release = release.map_err(|problem| problem.to_string())??;
    let release: Release =
        serde_json::from_slice(&release).map_err(|problem| problem.to_string())?;
    let newest = Version::read(&release.tag_name).ok_or("the newest version has no number")?;
    Ok(EngineUpdate {
        installed: installed.to_string(),
        newest: newest.to_string(),
        is_newer: newest > installed,
        can_install: manage(&updates.find_arguments).await.is_ok(),
    })
}

/// Windows asks the person itself before a program for everybody is changed.
pub async fn install() -> Result<(), String> {
    manage(&shipped().updates.install_arguments).await
}

/// For a PC that has no mpv yet.
pub async fn add() -> Result<(), String> {
    manage(&shipped().updates.add_arguments).await
}

/// The whole way to it where that is known: the Finder gives a program hardly any PATH.
pub fn package_manager() -> PathBuf {
    let name = &shipped().updates.package_manager;
    locate::program(name, shipped()).unwrap_or_else(|| name.into())
}

pub fn package() -> &'static str {
    &shipped().updates.package
}

/// For the installer of this program, which shows how far it is.
pub fn adding_arguments() -> Vec<String> {
    named(&shipped().updates.add_arguments).collect()
}

fn named(arguments: &[String]) -> impl Iterator<Item = String> + '_ {
    arguments.iter().map(|argument| argument.replace("{package}", package()))
}

async fn manage(arguments: &[String]) -> Result<(), String> {
    let manager = package_manager();
    let done = Command::new(&manager)
        .args(named(arguments))
        .stdin(Stdio::null())
        .without_console()
        .output()
        .await
        .map_err(|problem| format!("{}: {problem}", manager.display()))?;
    if done.status.success() {
        return Ok(());
    }
    let text = String::from_utf8_lossy(&done.stdout);
    let last = text.lines().rev().find(|line| !line.trim().is_empty());
    Err(last.unwrap_or("the package manager gave no reason").trim().to_string())
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
struct Version(u32, u32, u32);

impl Version {
    /// The first three numbers: "mpv v0.41.0-244-gaf9c81fa1 Copyright ..." is 0.41.0.
    fn read(text: &str) -> Option<Self> {
        text.split(|letter: char| !letter.is_ascii_digit() && letter != '.').find_map(|word| {
            let mut numbers = word.split('.').map(str::parse);
            match (numbers.next()?, numbers.next()?, numbers.next()?) {
                (Ok(major), Ok(minor), Ok(small)) => Some(Self(major, minor, small)),
                _ => None,
            }
        })
    }
}

impl std::fmt::Display for Version {
    fn fmt(&self, formatter: &mut std::fmt::Formatter) -> std::fmt::Result {
        write!(formatter, "{}.{}.{}", self.0, self.1, self.2)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn versions_are_read_and_compared_as_numbers() {
        let whole = "mpv v0.41.0-244-gaf9c81fa1 Copyright (c) 2000-2026 mpv projects";
        assert_eq!(Version::read(whole), Some(Version(0, 41, 0)));
        assert!(Version::read("v0.100.0") > Version::read("v0.41.2"));
        assert_eq!(Version::read("mpv git-master"), None);
    }
}
