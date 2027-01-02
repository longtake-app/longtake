//! The way mpv is spoken to: a named pipe of Windows.

use tokio::net::windows::named_pipe::{ClientOptions, NamedPipeClient};

pub type Pipe = NamedPipeClient;

/// The names that are made here are whole already.
pub fn address(name: &str) -> String {
    name.to_string()
}

pub fn open(address: &str) -> std::io::Result<Pipe> {
    ClientOptions::new().open(address)
}
