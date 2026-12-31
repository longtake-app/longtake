//! The pipe a person's mpv.conf names. Other programs look there to see what mpv is playing, such
//! as one that switches the screen to HDR, and they should find this engine too.

use std::path::Path;

use tokio::net::windows::named_pipe::ClientOptions;

const FILE_NAME: &str = "mpv.conf";
const OPTION: &str = "input-ipc-server=";
const COMMENT: char = '#';
const PROFILE: char = '[';

/// None when there is none, or when another mpv is listening on it already.
pub fn find(configuration_folder: &Path) -> Option<String> {
    let text = std::fs::read_to_string(configuration_folder.join(FILE_NAME)).ok()?;
    read(&text).filter(|name| !is_taken(name))
}

fn read(text: &str) -> Option<String> {
    let always = text.lines().map(str::trim).take_while(|line| !line.starts_with(PROFILE));
    let value = always.filter_map(|line| line.strip_prefix(OPTION)).last()?;
    let value = value.split(COMMENT).next().unwrap_or_default().trim().trim_matches(['"', '\'']);
    (!value.is_empty()).then(|| value.to_string())
}

fn is_taken(name: &str) -> bool {
    ClientOptions::new().open(name).is_ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_name_is_read_as_mpv_reads_it() {
        let name = r"\\.\pipe\mpv-screen";
        assert_eq!(
            read(&format!("# note\ninput-ipc-server={name}\nvo=gpu")).as_deref(),
            Some(name)
        );
        assert_eq!(read(&format!("input-ipc-server=\"{name}\" # why")).as_deref(), Some(name));
    }

    #[test]
    fn one_that_is_switched_off_does_not_count() {
        assert_eq!(read("#input-ipc-server=pipe\nvo=gpu"), None);
        assert_eq!(read("[film]\ninput-ipc-server=pipe"), None);
    }
}
