//! The way mpv is spoken to: a socket in the temporary folder, which is the person's alone.

use std::os::unix::net::UnixStream as Blocking;

use tokio::net::UnixStream;

pub type Pipe = UnixStream;

pub fn address(name: &str) -> String {
    std::env::temp_dir().join(name).to_string_lossy().into_owned()
}

pub fn open(address: &str) -> std::io::Result<Pipe> {
    let pipe = Blocking::connect(address)?;
    pipe.set_nonblocking(true)?;
    UnixStream::from_std(pipe)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A longer one is refused by the system.
    const LONGEST_ADDRESS: usize = 103;

    #[tokio::test]
    async fn a_socket_in_the_temporary_folder_can_be_reached() {
        let address = address(&format!("longtake-pipe-test-{}", std::process::id()));
        assert!(address.len() <= LONGEST_ADDRESS, "{address}");
        assert!(open(&address).is_err());
        let listener = std::os::unix::net::UnixListener::bind(&address).unwrap();
        assert!(open(&address).is_ok());
        drop(listener);
        std::fs::remove_file(&address).unwrap();
    }
}
