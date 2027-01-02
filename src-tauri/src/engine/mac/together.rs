//! Every mpv started here ends with this program. After a crash of this program one could stay:
//! a Mac has no jobs as Windows has, see docs/MAC.md.

use tokio::process::{Child, Command};

pub fn spawn(command: &mut Command) -> std::io::Result<Child> {
    command.kill_on_drop(true).spawn()
}

/// For one that was started without the asynchronous kind of command.
pub fn bind(_child: &std::process::Child) {}
