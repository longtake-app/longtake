//! The menu bar. macOS expects one, and the keys for copying in a text field come from it.

use tauri::menu::{AboutMetadata, Menu, MenuBuilder, MenuItemBuilder, SubmenuBuilder};
use tauri::{AppHandle, Emitter, Wry};

use crate::shell::window;

const SETTINGS: &str = "settings";
const QUIT: &str = "quit";
/// The page opens its settings when it hears this.
const SETTINGS_WANTED: &str = "settings-wanted";

pub fn set(app: &AppHandle) -> tauri::Result<()> {
    app.set_menu(build(app)?)?;
    app.on_menu_event(|app, event| match event.id().as_ref() {
        SETTINGS => drop(app.emit(SETTINGS_WANTED, ())),
        // As the button of the window does: the place in the film is written down first.
        QUIT => window::leave(app.clone(), false),
        _ => {}
    });
    Ok(())
}

fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let name = &app.package_info().name;
    let settings = MenuItemBuilder::with_id(SETTINGS, "Settings...").accelerator("Cmd+,");
    let quit = MenuItemBuilder::with_id(QUIT, format!("Quit {name}")).accelerator("Cmd+Q");
    let program = SubmenuBuilder::new(app, name)
        .about(Some(AboutMetadata::default()))
        .separator()
        .item(&settings.build(app)?)
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator()
        .item(&quit.build(app)?)
        .build()?;
    let edit = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;
    let window = SubmenuBuilder::new(app, "Window").minimize().maximize().fullscreen().build()?;
    MenuBuilder::new(app).items(&[&program, &edit, &window]).build()
}
