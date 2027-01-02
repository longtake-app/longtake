//! The media keys and the panel "Now Playing" of macOS.
//!
//! mpv could do this itself, but under its own name and with the name of the file. So it is told
//! not to, and the page says here what is playing.

use std::ptr::NonNull;
use std::sync::Mutex;

use block2::RcBlock;
use objc2::rc::Retained;
use objc2::runtime::AnyObject;
use objc2::AnyThread;
use objc2_app_kit::NSImage;
use objc2_core_foundation::CGSize;
use objc2_foundation::{NSData, NSMutableDictionary, NSNumber, NSString};
use objc2_media_player::{
    MPChangePlaybackPositionCommandEvent, MPMediaItemArtwork, MPMediaItemPropertyArtwork,
    MPMediaItemPropertyPlaybackDuration, MPMediaItemPropertyTitle, MPNowPlayingInfoCenter,
    MPNowPlayingInfoMediaType, MPNowPlayingInfoPropertyElapsedPlaybackTime,
    MPNowPlayingInfoPropertyMediaType, MPNowPlayingInfoPropertyPlaybackRate,
    MPNowPlayingPlaybackState, MPRemoteCommand, MPRemoteCommandCenter, MPRemoteCommandEvent,
    MPRemoteCommandHandlerStatus,
};
use tauri::{AppHandle, Manager, State};

use crate::engine::controller::Controller;
use crate::history::keeper::History;
use crate::shell::media_orders::{give, Order, Playing};

#[derive(Default)]
pub struct MediaControls(Mutex<Shown>);

#[derive(Clone, Default)]
struct Shown {
    playing: Option<Playing>,
    /// The film whose picture stands in the panel.
    film: Option<String>,
    picture: Option<Vec<u8>>,
}

/// The panel takes the name and the icon from the bundle.
pub fn name_program(_app: &AppHandle) {}

/// To be called on the main thread.
pub fn attach(app: &AppHandle, _window: isize) {
    // SAFETY: plain calls on the main thread; the system keeps the blocks.
    unsafe {
        let keys = MPRemoteCommandCenter::sharedCommandCenter();
        hear(app, &keys.playCommand(), Order::Play);
        hear(app, &keys.pauseCommand(), Order::Pause);
        hear(app, &keys.togglePlayPauseCommand(), Order::Toggle);
        hear(app, &keys.nextTrackCommand(), Order::Next);
        hear(app, &keys.previousTrackCommand(), Order::Previous);
        let app = app.clone();
        let moved = RcBlock::new(move |event: NonNull<MPRemoteCommandEvent>| {
            let event = event.cast::<MPChangePlaybackPositionCommandEvent>();
            give(&app, Order::Seek(event.as_ref().positionTime()));
            MPRemoteCommandHandlerStatus::Success
        });
        keys.changePlaybackPositionCommand().addTargetWithHandler(&moved);
    }
}

/// # Safety
/// To be called on the main thread.
unsafe fn hear(app: &AppHandle, key: &MPRemoteCommand, order: Order) {
    let app = app.clone();
    let pressed = RcBlock::new(move |_: NonNull<MPRemoteCommandEvent>| {
        give(&app, order);
        MPRemoteCommandHandlerStatus::Success
    });
    unsafe { key.addTargetWithHandler(&pressed) };
}

/// Nothing for a film that was closed.
#[tauri::command]
pub fn media_controls_show(
    app: AppHandle,
    media: State<'_, MediaControls>,
    controller: State<'_, Controller>,
    history: State<'_, History>,
    playing: Option<Playing>,
) -> Result<(), String> {
    let film = controller.film();
    {
        let mut shown = media.0.lock().unwrap();
        if shown.film != film {
            shown.picture = film.as_ref().and_then(|film| history.picture_of(film));
            shown.film = film;
        }
        shown.playing = playing;
    }
    tell(&app)
}

/// The picture that the history keeps of the film stands in the panel too.
pub fn show_picture(app: &AppHandle, picture: &[u8]) {
    app.state::<MediaControls>().0.lock().unwrap().picture = Some(picture.to_vec());
    if let Err(problem) = tell(app) {
        eprintln!("no picture for the media panel: {problem}");
    }
}

fn tell(app: &AppHandle) -> Result<(), String> {
    let shown = app.state::<MediaControls>().0.lock().unwrap().clone();
    // SAFETY: the panel is told on the main thread.
    let told = app.run_on_main_thread(move || unsafe { show(&shown) });
    told.map_err(|problem| problem.to_string())
}

/// # Safety
/// To be called on the main thread.
unsafe fn show(shown: &Shown) {
    let center = unsafe { MPNowPlayingInfoCenter::defaultCenter() };
    let Some(playing) = &shown.playing else {
        unsafe {
            center.setNowPlayingInfo(None);
            center.setPlaybackState(MPNowPlayingPlaybackState::Stopped);
        }
        return;
    };
    let (state, speed) = match playing.is_paused {
        true => (MPNowPlayingPlaybackState::Paused, 0.0),
        false => (MPNowPlayingPlaybackState::Playing, 1.0),
    };
    let number = NSNumber::new_f64;
    let facts = NSMutableDictionary::<NSString, AnyObject>::new();
    unsafe {
        let kind = NSNumber::new_usize(MPNowPlayingInfoMediaType::Video.0);
        facts.insert(MPMediaItemPropertyTitle, &NSString::from_str(&playing.title));
        facts.insert(MPMediaItemPropertyPlaybackDuration, &number(playing.duration));
        facts.insert(MPNowPlayingInfoPropertyElapsedPlaybackTime, &number(playing.position));
        facts.insert(MPNowPlayingInfoPropertyPlaybackRate, &number(speed));
        facts.insert(MPNowPlayingInfoPropertyMediaType, &kind);
        if let Some(artwork) = shown.picture.as_deref().and_then(|picture| draw(picture)) {
            facts.insert(MPMediaItemPropertyArtwork, &artwork);
        }
        center.setNowPlayingInfo(Some(&facts));
        center.setPlaybackState(state);
        let keys = MPRemoteCommandCenter::sharedCommandCenter();
        keys.nextTrackCommand().setEnabled(playing.has_next);
        keys.previousTrackCommand().setEnabled(playing.has_previous);
    }
}

/// # Safety
/// To be called on the main thread.
unsafe fn draw(picture: &[u8]) -> Option<Retained<MPMediaItemArtwork>> {
    let image = NSImage::initWithData(NSImage::alloc(), &NSData::with_bytes(picture))?;
    let size = image.size();
    // The block holds the picture as long as the panel may ask for it.
    let give = RcBlock::new(move |_: CGSize| NonNull::from(&*image));
    let artwork = MPMediaItemArtwork::alloc();
    Some(unsafe { MPMediaItemArtwork::initWithBoundsSize_requestHandler(artwork, size, &give) })
}
