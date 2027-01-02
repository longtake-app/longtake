//! What the page asks about phones, and what it is told.

use std::sync::Arc;

use qrcode::{Color, EcLevel, QrCode};
use serde::Serialize;
use tauri::http::{Request, Response};
use tauri::{AppHandle, Emitter, State};
use tokio::sync::Mutex;

use super::configuration::shipped;
use super::door::{Door, House, Making};
use super::guests::{Listed, Pass};
use super::network::{self, Place as Home};
use super::phones::{written, Phones};
use super::scene::Scene;
use super::words::{Order, Place};
use crate::preview;

const ORDER: &str = "phone-order";
const NEWS: &str = "phone-news";

/// There is none until somebody asks for it, and it goes with the last phone.
#[derive(Default)]
pub struct Entrance(Mutex<Option<Opened>>);

struct Opened {
    door: Door,
    home: Home,
    phones: Arc<Phones>,
}

/// The code on the screen. Its address is given to nobody, only drawn.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Code {
    /// The dark parts, as the way of a pen over `size` by `size` squares.
    drawing: String,
    size: usize,
    seconds: u64,
}

struct Program(AppHandle, std::sync::Weak<Phones>);

impl House for Program {
    fn order(&self, order: Order) {
        let _ = self.0.emit(ORDER, order);
    }

    fn picture(&self, place: Place) -> Making {
        let app = self.0.clone();
        Box::pin(async move {
            let address = match place {
                Place::Moment { seconds } => format!("/moment?seconds={seconds:.1}"),
                Place::History { identifier } => format!("/history/{identifier}"),
            };
            let request = Request::builder().uri(address).body(Vec::new()).ok()?;
            let answer: Response<Vec<u8>> = preview::pages::answer(&app, &request).await;
            answer.status().is_success().then(|| answer.into_body())
        })
    }

    fn phones_changed(&self) {
        let phones = self.1.upgrade().map(|phones| phones.list()).unwrap_or_default();
        let _ = self.0.emit(NEWS, phones);
    }
}

/// A browser keeps what stands behind the "#" to itself: the website never hears of it.
fn address_of(door: &Door, pass: &Pass) -> String {
    let code = [&[shipped().version], &door.bytes[..], &pass.bytes()].concat();
    format!("{}#{}", shipped().address, written(&code))
}

fn draw(address: &str) -> Result<Code, String> {
    // Nothing covers a screen. Fewer and larger squares help a camera more than repairs do.
    let code = QrCode::with_error_correction_level(address, EcLevel::L)
        .map_err(|problem| problem.to_string())?;
    let size = code.width();
    let drawing = code
        .to_colors()
        .into_iter()
        .enumerate()
        .filter(|(_, colour)| *colour == Color::Dark)
        .map(|(place, _)| format!("M{} {}h1v1h-1z", place % size, place / size))
        .collect();
    Ok(Code { drawing, size, seconds: shipped().offer().as_secs() })
}

/// Opens the door if it is not open yet, and draws a new code.
#[tauri::command]
pub async fn phone_show(app: AppHandle, entrance: State<'_, Entrance>) -> Result<Code, String> {
    let mut held = entrance.0.lock().await;
    let home = network::find()?;
    // In another network the old address leads nowhere, and its phones are not here.
    if held.as_ref().is_none_or(|opened| opened.home != home) {
        *held = None;
        let phones = Arc::new(Phones::default());
        let house = Arc::new(Program(app.clone(), Arc::downgrade(&phones)));
        let door = Door::open(home, house, phones.clone()).await?;
        *held = Some(Opened { door, home, phones });
        let _ = app.emit(NEWS, Vec::<Listed>::new());
    }
    let opened = held.as_ref().ok_or("there is no door")?;
    let pass = opened.phones.offer()?;
    draw(&address_of(&opened.door, &pass))
}

/// The code is not on the screen any more, so it is worth nothing either.
#[tauri::command]
pub async fn phone_hide(entrance: State<'_, Entrance>) -> Result<(), String> {
    let mut held = entrance.0.lock().await;
    if let Some(opened) = held.as_ref() {
        opened.phones.withdraw();
        if opened.phones.is_empty() {
            *held = None;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn phone_remove(
    app: AppHandle,
    entrance: State<'_, Entrance>,
    number: u32,
) -> Result<(), String> {
    if let Some(opened) = entrance.0.lock().await.as_ref() {
        opened.phones.remove(number);
        let _ = app.emit(NEWS, opened.phones.list());
    }
    Ok(())
}

/// Closes the door and forgets every phone.
#[tauri::command]
pub async fn phone_end(app: AppHandle, entrance: State<'_, Entrance>) -> Result<(), String> {
    *entrance.0.lock().await = None;
    let _ = app.emit(NEWS, Vec::<Listed>::new());
    Ok(())
}

#[tauri::command]
pub async fn phone_tell(entrance: State<'_, Entrance>, scene: Scene) -> Result<(), String> {
    if let Some(opened) = entrance.0.lock().await.as_ref() {
        opened.phones.tell(scene);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_code_is_drawn_square_by_square() {
        let code = draw("https://longtakeplayer.com/remote/#abc").unwrap();
        // The corner of every such code is dark.
        assert!(code.drawing.starts_with("M0 0h1v1h-1z"));
        assert!(code.size > 20 && code.drawing.len() > code.size);
    }
}
