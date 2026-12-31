//! Holds the one cast there can be: the door, the talk with the television, and the orders for it.

use std::sync::mpsc::{channel, Sender};
use std::sync::Mutex;

use serde_json::Value;
use tauri::{AppHandle, Emitter};

use super::configuration::shipped;
use super::conversation::{CastNews, Conversation, Ending, Film, Order, Source};
use super::discovery::Television;
use super::encoder::{Choices, Encoder};
use super::link::Link;
use super::server::{Offer, Server, Supply};

pub const NEWS: &str = "cast-news";
pub const ENDED: &str = "cast-ended";
pub const FAILED: &str = "cast-failed";

#[derive(Default)]
pub struct Caster(Mutex<Option<Sender<Order>>>);

pub struct Cast {
    pub television: Television,
    pub film: String,
    pub title: String,
    pub duration: f64,
    pub position: f64,
    pub supply: Supply,
}

/// What the person asked for, once it is known how the film is given.
pub fn supply_of(
    engine: &std::path::Path,
    original_kind: Option<String>,
    choices: Choices,
) -> Result<Supply, String> {
    match original_kind {
        Some(kind) => Ok(Supply::Original(kind)),
        None => Ok(Supply::Converted(Encoder::find(engine)?, choices)),
    }
}

impl Caster {
    pub fn begin(&self, app: &AppHandle, cast: Cast) {
        let (sender, orders) = channel();
        // An earlier one ends by itself: nobody is left who could give it an order.
        *self.0.lock().unwrap() = Some(sender);
        let app = app.clone();
        std::thread::spawn(move || {
            let tell = |news: CastNews| drop(app.emit(NEWS, news));
            let _ = match hold(cast, &orders, &tell) {
                Ok(ending) => app.emit(ENDED, ending == Ending::Finished),
                Err(problem) => app.emit(FAILED, problem),
            };
        });
    }

    /// The media keys are meant for the television while one plays.
    pub fn takes(&self, command: &[Value]) -> bool {
        let is_casting = self.0.lock().unwrap().is_some();
        let order = match command.first().and_then(Value::as_str) {
            Some("seek") => command[1].as_f64().map(Order::Seek),
            Some("set_property") if command[2] == true => Some(Order::Pause),
            Some("set_property") => Some(Order::Play),
            _ => None,
        };
        match order.filter(|_| is_casting) {
            Some(order) => {
                self.order(order);
                true
            }
            None => false,
        }
    }

    pub fn order(&self, order: Order) {
        let mut sender = self.0.lock().unwrap();
        let is_heard = sender.as_ref().is_some_and(|sender| sender.send(order).is_ok());
        if !is_heard || order == Order::Stop {
            *sender = None;
        }
    }
}

fn hold(
    cast: Cast,
    orders: &std::sync::mpsc::Receiver<Order>,
    tell: &dyn Fn(CastNews),
) -> Result<Ending, String> {
    let Cast { television, film, title, duration, position, supply } = cast;
    let original_kind = match &supply {
        Supply::Original(kind) => Some(kind.clone()),
        Supply::Converted(..) => None,
    };
    let link = Link::open((television.address, television.port).into(), shipped().listen())?;
    let server = Server::open(Offer { film, supply }, television.address);
    let server = server.map_err(|problem| problem.to_string())?;
    let address = server.address.clone();
    let can_seek = original_kind.is_some();
    let source = move |from: f64| match &original_kind {
        Some(kind) => Source { address: address.clone(), kind: kind.clone(), begins_at: 0.0 },
        None => Source {
            address: format!("{address}?from={from:.2}"),
            kind: shipped().converted.kind.clone(),
            begins_at: from,
        },
    };
    let film = Film { title, duration, can_seek, source: Box::new(source) };
    Conversation::new(link, film, position, shipped()).hold(orders, tell)
}
