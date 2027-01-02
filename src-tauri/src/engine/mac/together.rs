//! Every mpv started here ends with this program, even when this program ends in a crash: each one
//! holds the other end of a line, and mpv quits when that line is cut.

use std::io::{copy, sink};
use std::os::fd::{AsRawFd, RawFd};
use std::os::unix::net::UnixStream;
use std::sync::OnceLock;

use tokio::process::{Child, Command};

use super::configuration::shipped;
use super::locate;

const SEARCHED_FOLDERS: &str = "PATH";

/// What mpv has to be started with. Empty only when the system gives no line.
pub fn arguments() -> Vec<String> {
    line().map(|end| format!("--input-ipc-client=fd://{end}")).into_iter().collect()
}

/// The Finder starts programs without the folders of Homebrew, in which mpv looks for yt-dlp.
pub fn spawn(command: &mut Command) -> std::io::Result<Child> {
    let folders = std::env::join_paths(locate::folders(shipped())).ok();
    command.envs(folders.map(|folders| (SEARCHED_FOLDERS, folders)));
    command.kill_on_drop(true).spawn()
}

/// The line does it, for one that was started without the asynchronous kind of command too.
pub fn bind(_child: &std::process::Child) {}

/// The end that every mpv inherits. Ours is held until the very end, by the one who listens.
fn line() -> Option<RawFd> {
    static LINE: OnceLock<Option<UnixStream>> = OnceLock::new();
    let theirs = LINE.get_or_init(|| lay().inspect_err(|problem| eprintln!("{problem}")).ok());
    theirs.as_ref().map(AsRawFd::as_raw_fd)
}

fn lay() -> std::io::Result<UnixStream> {
    let (mut ours, theirs) = UnixStream::pair()?;
    // SAFETY: the end is open, and only the mark that keeps it from other programs is taken away.
    if unsafe { libc::fcntl(theirs.as_raw_fd(), libc::F_SETFD, 0) } != 0 {
        return Err(std::io::Error::last_os_error());
    }
    // mpv tells its news here as well. Nobody needs them, but it must never wait to be heard.
    std::thread::spawn(move || copy(&mut ours, &mut sink()));
    Ok(theirs)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_engine_gets_the_same_line() {
        let first = arguments();
        assert!(first[0].starts_with("--input-ipc-client=fd://"), "{first:?}");
        assert_eq!(first, arguments());
    }
}
