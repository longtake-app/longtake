//! What is playing, as the page tells it to the media panel of the system, and what the media keys
//! ask of mpv.

use serde::Deserialize;
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

use crate::cast::caster::Caster;
use crate::engine::controller::Controller;

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Playing {
    pub title: String,
    pub is_paused: bool,
    pub position: f64,
    pub duration: f64,
    pub has_previous: bool,
    pub has_next: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Order {
    Play,
    Pause,
    /// One key for both, which Windows splits by itself.
    #[cfg_attr(windows, allow(dead_code))]
    Toggle,
    Next,
    Previous,
    /// To this second.
    Seek(f64),
}

fn command_of(order: Order) -> Vec<Value> {
    match order {
        Order::Play => vec![json!("set_property"), json!("pause"), json!(false)],
        Order::Pause => vec![json!("set_property"), json!("pause"), json!(true)],
        Order::Toggle => vec![json!("cycle"), json!("pause")],
        Order::Next => vec![json!("playlist-next")],
        Order::Previous => vec![json!("playlist-prev")],
        Order::Seek(seconds) => vec![json!("seek"), json!(seconds), json!("absolute+exact")],
    }
}

/// To the television while something is cast, else to mpv.
pub fn give(app: &AppHandle, order: Order) {
    let command = command_of(order);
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_order_is_something_the_engine_understands() {
        assert_eq!(command_of(Order::Play)[2], json!(false));
        assert_eq!(command_of(Order::Pause)[2], json!(true));
        assert_eq!(command_of(Order::Next), [json!("playlist-next")]);
        assert_eq!(command_of(Order::Seek(12.5))[1], json!(12.5));
    }
}
