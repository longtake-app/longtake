//! What macOS tells the whole program, and not its window.

use tauri::{AppHandle, Manager, RunEvent, Url};

use crate::engine::controller::Controller;
use crate::shell::{playing, window};

pub fn hear(app: &AppHandle, event: RunEvent) {
    match event {
        // A film from the Finder or from the Dock: nothing of it stands on the command line.
        RunEvent::Opened { urls } => {
            playing::open(app, playing::opening_of(urls.iter().map(place_of).collect()));
            window::show(app);
        }
        RunEvent::Reopen { .. } => window::show(app),
        // "Quit" of the Dock does not ask the window, and mpv must not go on alone.
        RunEvent::Exit => {
            tauri::async_runtime::block_on(app.state::<Controller>().stop(app));
        }
        _ => {}
    }
}

/// Files by their way, and everything else as it is.
fn place_of(address: &Url) -> String {
    let file = address.to_file_path().ok();
    file.map_or_else(|| address.to_string(), |file| file.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_film_from_the_finder_is_a_file_and_a_website_stays_one() {
        let of = |address: &str| place_of(&address.parse().unwrap());
        assert_eq!(of("file:///Users/one/A%20film.mkv"), "/Users/one/A film.mkv");
        assert_eq!(of("https://example.com/a"), "https://example.com/a");
    }
}
