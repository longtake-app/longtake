//! The window of the installer and the uninstaller. `installer/hooks.nsh` starts a copy of this
//! program with `--setup`, and the window runs the same installer again without a window.

pub mod commands;
mod configuration;
mod installed;
mod job;
mod place;
mod player_engine;
mod quiet;
mod shelter;
mod window;
mod work;

use tauri::Manager;

use crate::settings::Settings;
use crate::shell::places::ProgramPlaces;
use commands::Working;
pub use job::Job;

pub fn run(job: Job, context: tauri::Context) {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(job)
        .manage(Working::default())
        .invoke_handler(tauri::generate_handler![
            commands::setup_begin,
            commands::setup_cancel,
            commands::setup_facts,
            commands::setup_folder,
            commands::setup_keep,
            commands::setup_offer_default,
            commands::setup_open_page,
            commands::setup_open_program,
            commands::setup_ready,
            crate::shell::default_player::default_player_read,
        ])
        .setup(|app| {
            let places = ProgramPlaces::find(app.handle())?;
            app.manage(Settings::open(&places.data));
            app.manage(places);
            Ok(window::build(app.handle())?)
        })
        .run(context)
        .expect("the window of the installer could not be opened");
}
