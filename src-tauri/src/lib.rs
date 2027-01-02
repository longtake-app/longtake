//! A calm, modern window around mpv.

// What docs/MAC.md still lists is not called on a Mac. This line goes with the last of it.
#![cfg_attr(target_os = "macos", allow(dead_code))]

mod cast;
mod configuration;
mod engine;
mod extensions;
mod history;
mod phone;
mod preview;
mod renewal;
mod settings;
#[cfg(windows)]
mod setup;
mod shell;
mod storage;

use tauri::{App, Manager};

use cast::caster::Caster;
use cast::commands::Televisions;
use engine::controller::Controller;
use engine::opening::Opening;
use extensions::registry;
use history::keeper::History;
use phone::commands::Entrance;
use preview::maker::Previews;
use renewal::Renewal;
use settings::{Settings, UNRECORDED};
#[cfg(windows)]
use setup::Job;
use shell::media_controls::{self, MediaControls};
use shell::places::ProgramPlaces;
use shell::{events, playing, screen, window};

const PANEL_SCHEME: &str = "extension";
const PICTURE_SCHEME: &str = "picture";

/// On Windows the same program is its own installer window: see `setup`.
pub fn run() {
    let context = tauri::generate_context!();
    #[cfg(windows)]
    if let Some(job) = Job::read(std::env::args().skip(1)) {
        return setup::run(job, context);
    }
    play(context)
}

fn play(context: tauri::Context) {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, arguments, folder| {
            playing::open(app, Opening::read(arguments.into_iter().skip(1), &folder));
            window::show(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(Controller::default())
        .manage(playing::Waiting::default())
        .manage(MediaControls::default())
        .manage(Caster::default())
        .manage(Televisions::default())
        .manage(Entrance::default())
        .manage(Renewal::default())
        .invoke_handler(tauri::generate_handler![
            cast::commands::cast_begin,
            cast::commands::cast_find,
            cast::commands::cast_pause,
            cast::commands::cast_play,
            cast::commands::cast_seek,
            cast::commands::cast_stop,
            engine::commands::engine_add,
            engine::commands::engine_command,
            engine::commands::engine_update_install,
            engine::commands::engine_update_look,
            extensions::commands::extension_inspect,
            extensions::commands::extension_install,
            extensions::commands::extension_remove,
            extensions::commands::extension_set_enabled,
            extensions::commands::extension_set_updates_itself,
            extensions::commands::extension_show_folder,
            extensions::commands::extension_storage_read,
            extensions::commands::extension_storage_write,
            extensions::commands::extensions_list,
            extensions::sources::commands::catalogue_fetch,
            extensions::sources::commands::catalogue_read,
            extensions::sources::commands::catalogue_renew,
            extensions::sources::commands::extension_fetch_update,
            extensions::sources::commands::extension_updates,
            extensions::sources::commands::github_fetch,
            extensions::sources::commands::website_open,
            extensions::subtitles::subtitles_keep,
            history::commands::history_forget,
            history::commands::history_list,
            phone::commands::phone_end,
            phone::commands::phone_hide,
            phone::commands::phone_remove,
            phone::commands::phone_show,
            phone::commands::phone_tell,
            renewal::commands::program_update_fetch,
            renewal::commands::program_update_look,
            renewal::commands::program_update_restart,
            settings::commands::settings_change,
            settings::commands::settings_read,
            shell::commands::page_ready,
            shell::commands::personal_shaders,
            shell::commands::play_again,
            shell::commands::play_files,
            shell::commands::program_facts,
            shell::commands::stop_playing,
            shell::commands::window_buttons_show,
            shell::default_player::default_player_offer,
            shell::default_player::default_player_read,
            shell::fonts::fonts_list,
            shell::media_controls::media_controls_show,
            shell::report::report_versions,
            shell::taskbar::taskbar_progress_show,
        ])
        .register_uri_scheme_protocol(PANEL_SCHEME, |context, request| {
            let app = context.app_handle();
            let settings = app.state::<Settings>();
            let places = app.state::<ProgramPlaces>().extensions(&settings);
            let extensions = registry::list(&places, &settings);
            extensions::pages::answer(request.uri().path(), &extensions)
        })
        .register_asynchronous_uri_scheme_protocol(PICTURE_SCHEME, |context, request, responder| {
            let app = context.app_handle().clone();
            tauri::async_runtime::spawn(async move {
                responder.respond(preview::pages::answer(&app, &request).await);
            });
        })
        .setup(|app| set_up(app).map_err(Into::into))
        .build(context)
        .expect("the program could not be started")
        .run(events::hear);
}

fn set_up(app: &mut App) -> tauri::Result<()> {
    let places = ProgramPlaces::find(app.handle())?;
    let settings = Settings::open(&places.data);
    app.manage(History::open(&places.data, settings.texts(UNRECORDED)));
    app.manage(settings);
    app.manage(Previews::new(places.data.clone()));
    app.manage(places);
    let folder = std::env::current_dir().unwrap_or_default();
    let opening = Opening::read(std::env::args().skip(1), &folder.to_string_lossy());
    // A Mac may have brought a film already, before anything here was ready.
    if !opening.files.is_empty() {
        playing::open(app.handle(), opening);
    }
    #[cfg(target_os = "macos")]
    shell::menu::set(app.handle())?;
    media_controls::name_program(app.handle());
    window::build(app.handle())?;
    if let Ok(window) = window::handle(app.handle()) {
        media_controls::attach(app.handle(), window);
    }
    tauri::async_runtime::spawn(screen::follow(app.handle().clone()));
    Ok(())
}
