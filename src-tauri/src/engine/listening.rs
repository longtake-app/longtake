//! Passes on what the engine tells: to the page, and to the history.

use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::mpsc::UnboundedReceiver;

use super::configuration::shipped;
use super::controller::Controller;
use super::news::{News, ENDED, NEWS};
use crate::configuration::shipped as shipped_application;
use crate::history::keeper::History;
use crate::preview::maker::{Moment, Previews};
use crate::shell::media_controls;

const FILM: &str = "path";

pub async fn pass_on(app: AppHandle, mut incoming: UnboundedReceiver<Value>, identifier: u32) {
    let mut news = News::default();
    let mut flush = tokio::time::interval(shipped().flush_interval());
    loop {
        let is_due = tokio::select! {
            message = incoming.recv() => match message {
                Some(message) => news.add(message),
                None => break,
            },
            _ = flush.tick() => true,
        };
        if let Some(told) = is_due.then(|| news.take()).flatten() {
            tell(&app, told);
        }
    }
    // One that was let go for another has nothing more to say.
    if app.state::<Controller>().is_current(identifier).await {
        app.state::<Controller>().stop(&app).await;
        let _ = app.emit(ENDED, ());
    }
}

fn tell(app: &AppHandle, news: News) {
    if let Some(film) = news.properties.get(FILM) {
        app.state::<Controller>().learn_film(film.as_str());
    }
    if let Some((film, seconds)) = app.state::<History>().hear(&news) {
        tauri::async_runtime::spawn(keep_picture(app.clone(), film, seconds));
    }
    let _ = app.emit(NEWS, news);
}

async fn keep_picture(app: AppHandle, film: String, seconds: f64) {
    let Some(program) = app.state::<Controller>().program() else { return };
    let step = (seconds / shipped_application().preview.step_seconds) as u64;
    let moment = Moment { film: film.clone(), step };
    if let Ok(picture) = app.state::<Previews>().picture(&program, moment).await {
        app.state::<History>().keep_picture(&film, &picture);
        if app.state::<Controller>().film().as_deref() == Some(&film) {
            media_controls::show_picture(&app, &picture);
        }
    }
}
