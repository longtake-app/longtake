//! Starts mpv so that it draws into a window of ours and listens on a pipe of its own.

use std::path::Path;
use std::process::Stdio;
use std::sync::atomic::{AtomicU32, Ordering};

use tokio::process::{Child, Command};

use super::configuration::EngineConfiguration;
use super::opening::Opening;
use super::together;

/// No console window for mpv or for what it starts.
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

pub struct Launch<'a> {
    pub program: &'a Path,
    pub window: isize,
    pub scripts: &'a [String],
    pub options: &'a [String],
    pub opening: &'a Opening,
}

/// Another name for every start: the pipe of an engine that is still ending must not be met.
pub fn next_pipe_name(configuration: &EngineConfiguration) -> String {
    static STARTS: AtomicU32 = AtomicU32::new(0);
    let start = STARTS.fetch_add(1, Ordering::Relaxed);
    format!("{}-{}-{start}", configuration.pipe_prefix, std::process::id())
}

pub fn start(
    launch: &Launch,
    pipe_name: &str,
    configuration: &EngineConfiguration,
) -> std::io::Result<Child> {
    let mut command = Command::new(launch.program);
    command
        .args(arguments(launch, pipe_name, configuration))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW);
    together::spawn(&mut command)
}

/// Later options win over earlier ones in mpv, so what this window cannot do without comes last,
/// and only the person's files stand behind it.
fn arguments(launch: &Launch, pipe_name: &str, configuration: &EngineConfiguration) -> Vec<String> {
    let mut arguments: Vec<String> = launch.options.to_vec();
    arguments.extend(launch.opening.options.iter().cloned());
    arguments.extend(launch.scripts.iter().map(|script| format!("--scripts-append={script}")));
    arguments.extend(configuration.arguments.iter().cloned());
    arguments.push(format!("--input-ipc-server={pipe_name}"));
    // mpv reads the handle as an unsigned number of 32 bits.
    arguments.push(format!("--wid={}", launch.window as u32));
    if !launch.opening.files.is_empty() {
        arguments.push("--".to_string());
        arguments.extend(launch.opening.files.iter().cloned());
    }
    arguments
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::configuration::shipped;

    #[test]
    fn nothing_a_person_adds_can_take_the_window_or_the_pipe_away() {
        let opening = Opening {
            options: vec!["--wid=1".into(), "--osc=yes".into()],
            files: vec!["D:\\--film.mkv".into()],
        };
        let launch = Launch {
            program: Path::new("mpv.exe"),
            window: 42,
            scripts: &["D:\\one.lua".to_string()],
            options: &["--volume=60".to_string()],
            opening: &opening,
        };
        let arguments = arguments(&launch, "pipe", shipped());
        let last = |name: &str| arguments.iter().rfind(|each| each.starts_with(name)).unwrap();
        assert_eq!(last("--wid="), "--wid=42");
        assert_eq!(last("--osc="), "--osc=no");
        assert_eq!(arguments[arguments.len() - 2..], ["--", "D:\\--film.mkv"]);
        assert!(arguments.contains(&"--scripts-append=D:\\one.lua".to_string()));
    }

    #[test]
    fn every_start_has_a_pipe_of_its_own() {
        assert_ne!(next_pipe_name(shipped()), next_pipe_name(shipped()));
    }
}
