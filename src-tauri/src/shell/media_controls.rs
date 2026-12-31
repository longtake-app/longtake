//! The media keys of the keyboard and the media panel of Windows.
//!
//! mpv could do this itself, but under its own name and with the name of the file. So it is told
//! not to, and the page says here what is playing.

use std::sync::Mutex;

use serde::Deserialize;
use serde_json::{json, Value};
use tauri::{AppHandle, Manager, State};
use windows::core::{factory, Ref, HSTRING};
use windows::Foundation::{TimeSpan, TypedEventHandler};
use windows::Media::{
    MediaPlaybackStatus, MediaPlaybackType, PlaybackPositionChangeRequestedEventArgs as Moved,
    SystemMediaTransportControls as Controls, SystemMediaTransportControlsButton as Button,
    SystemMediaTransportControlsButtonPressedEventArgs as Pressed,
    SystemMediaTransportControlsTimelineProperties as Timeline,
};
use windows::Storage::Streams::{
    DataWriter, InMemoryRandomAccessStream, RandomAccessStreamReference,
};
use windows::Win32::Foundation::HWND;
use windows::Win32::System::WinRT::ISystemMediaTransportControlsInterop;
use windows::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID;

use crate::cast::caster::Caster;
use crate::engine::controller::Controller;
use crate::history::keeper::History;

/// Windows counts time in steps of 100 nanoseconds.
const STEPS_PER_SECOND: f64 = 10_000_000.0;

/// None where Windows has no such panel. Everything else works without it.
#[derive(Default)]
pub struct MediaControls {
    controls: Mutex<Option<Controls>>,
    /// The film whose picture stands in the panel.
    pictured: Mutex<Option<String>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Playing {
    title: String,
    is_paused: bool,
    position: f64,
    duration: f64,
    has_previous: bool,
    has_next: bool,
}

/// The panel shows the name and the icon that belong to this identifier.
pub fn name_program(app: &AppHandle) {
    let identifier = HSTRING::from(app.config().identifier.as_str());
    // SAFETY: Windows copies the text during the call.
    let _ = unsafe { SetCurrentProcessExplicitAppUserModelID(&identifier) };
}

pub fn attach(app: &AppHandle, window: isize) {
    match prepare(app, window) {
        Ok(controls) => *app.state::<MediaControls>().controls.lock().unwrap() = Some(controls),
        Err(problem) => eprintln!("no media keys: {problem}"),
    }
}

fn prepare(app: &AppHandle, window: isize) -> windows::core::Result<Controls> {
    let interop = factory::<Controls, ISystemMediaTransportControlsInterop>()?;
    // SAFETY: the window belongs to this program and lives as long as it.
    let controls: Controls = unsafe { interop.GetForWindow(HWND(window as *mut _))? };
    controls.SetIsEnabled(false)?;
    controls.SetIsPlayEnabled(true)?;
    controls.SetIsPauseEnabled(true)?;
    controls.SetIsStopEnabled(true)?;
    let pressed_in = app.clone();
    controls.ButtonPressed(&TypedEventHandler::new(move |_, event: Ref<Pressed>| {
        let event = event.ok()?;
        if let Some(command) = command_of(event.Button()?) {
            give(&pressed_in, command);
        }
        Ok(())
    }))?;
    let moved_in = app.clone();
    controls.PlaybackPositionChangeRequested(&TypedEventHandler::new(
        move |_, event: Ref<Moved>| {
            let event = event.ok()?;
            let seconds = event.RequestedPlaybackPosition()?.Duration as f64 / STEPS_PER_SECOND;
            give(&moved_in, vec![json!("seek"), json!(seconds), json!("absolute+exact")]);
            Ok(())
        },
    ))?;
    Ok(controls)
}

fn command_of(button: Button) -> Option<Vec<Value>> {
    let command = match button {
        Button::Play => json!(["set_property", "pause", false]),
        Button::Pause | Button::Stop => json!(["set_property", "pause", true]),
        Button::Next => json!(["playlist-next"]),
        Button::Previous => json!(["playlist-prev"]),
        _ => return None,
    };
    command.as_array().cloned()
}

fn give(app: &AppHandle, command: Vec<Value>) {
    if app.state::<Caster>().takes(&command) {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(problem) = app.state::<Controller>().ask(&app, &command).await {
            eprintln!("{problem}");
        }
    });
}

/// Nothing for a film that was closed.
#[tauri::command]
pub fn media_controls_show(
    media: State<'_, MediaControls>,
    controller: State<'_, Controller>,
    history: State<'_, History>,
    playing: Option<Playing>,
) -> Result<(), String> {
    let controls = media.controls.lock().unwrap().clone();
    let Some(controls) = controls.as_ref() else { return Ok(()) };
    let film = controller.film();
    if std::mem::replace(&mut *media.pictured.lock().unwrap(), film.clone()) != film {
        let kept = film.and_then(|film| history.picture_of(&film));
        put_picture(controls, kept.as_deref()).map_err(|problem| problem.to_string())?;
    }
    let shown = match playing {
        Some(playing) => show(controls, &playing),
        None => controls.SetIsEnabled(false),
    };
    shown.map_err(|problem| problem.to_string())
}

fn show(controls: &Controls, playing: &Playing) -> windows::core::Result<()> {
    let is_paused = playing.is_paused;
    let status = if is_paused { MediaPlaybackStatus::Paused } else { MediaPlaybackStatus::Playing };
    controls.SetIsEnabled(true)?;
    controls.SetPlaybackStatus(status)?;
    controls.SetIsPreviousEnabled(playing.has_previous)?;
    controls.SetIsNextEnabled(playing.has_next)?;
    let updater = controls.DisplayUpdater()?;
    updater.SetType(MediaPlaybackType::Video)?;
    updater.VideoProperties()?.SetTitle(&HSTRING::from(playing.title.as_str()))?;
    updater.Update()?;
    let timeline = Timeline::new()?;
    timeline.SetStartTime(span(0.0))?;
    timeline.SetMinSeekTime(span(0.0))?;
    timeline.SetEndTime(span(playing.duration))?;
    timeline.SetMaxSeekTime(span(playing.duration))?;
    timeline.SetPosition(span(playing.position))?;
    controls.UpdateTimelineProperties(&timeline)
}

fn span(seconds: f64) -> TimeSpan {
    TimeSpan { Duration: (seconds.max(0.0) * STEPS_PER_SECOND) as i64 }
}

/// The picture that the history keeps of the film stands in the panel too.
pub fn show_picture(app: &AppHandle, picture: &[u8]) {
    let controls = app.state::<MediaControls>().controls.lock().unwrap().clone();
    if let Some(problem) = controls.and_then(|controls| put_picture(&controls, Some(picture)).err())
    {
        eprintln!("no picture for the media panel: {problem}");
    }
}

/// None takes the last one away, so that no film stands there with the picture of another.
fn put_picture(controls: &Controls, picture: Option<&[u8]>) -> windows::core::Result<()> {
    let updater = controls.DisplayUpdater()?;
    let Some(picture) = picture else {
        updater.SetThumbnail(None)?;
        return updater.Update();
    };
    let stream = InMemoryRandomAccessStream::new()?;
    let writer = DataWriter::CreateDataWriter(&stream)?;
    writer.WriteBytes(picture)?;
    writer.StoreAsync()?.get()?;
    writer.DetachStream()?;
    stream.Seek(0)?;
    updater.SetThumbnail(&RandomAccessStreamReference::CreateFromStream(&stream)?)?;
    updater.Update()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_key_is_something_the_engine_understands() {
        assert_eq!(command_of(Button::Play).unwrap()[2], json!(false));
        assert_eq!(command_of(Button::Pause).unwrap()[2], json!(true));
        assert_eq!(command_of(Button::Next).unwrap(), [json!("playlist-next")]);
        assert_eq!(command_of(Button::Record), None);
    }
}
