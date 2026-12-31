//! `http://picture.localhost/moment?film=…&seconds=…` and `http://picture.localhost/history/…`.

use tauri::http::{Request, Response, StatusCode, Uri};
use tauri::{AppHandle, Manager};

use super::maker::{Moment, Previews};
use crate::configuration::shipped;
use crate::engine::controller::Controller;
use crate::history::keeper::History;

const JPEG: &str = "image/jpeg";
const MOMENT: &str = "/moment";
const HISTORY: &str = "/history/";

pub async fn answer(app: &AppHandle, request: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    let address = request.uri();
    let picture = match address.path() {
        MOMENT => moment_picture(app, address).await,
        path => path.strip_prefix(HISTORY).and_then(|name| app.state::<History>().picture(name)),
    };
    let response = match picture {
        Some(picture) => Response::builder()
            .header("Content-Type", JPEG)
            .header("Cache-Control", "no-store")
            .header("Access-Control-Allow-Origin", "*")
            .body(picture),
        None => Response::builder().status(StatusCode::NOT_FOUND).body(Vec::new()),
    };
    response.expect("the headers are plain")
}

/// Only of the film that plays: the page has no other to ask about.
async fn moment_picture(app: &AppHandle, address: &Uri) -> Option<Vec<u8>> {
    let seconds: f64 = value(address, "seconds")?.parse().ok()?;
    let controller = app.state::<Controller>();
    let film = controller.film()?;
    let program = controller.program()?;
    let step = (seconds.max(0.0) / shipped().preview.step_seconds) as u64;
    let made = app.state::<Previews>().picture(&program, Moment { film, step }).await;
    made.inspect_err(|problem| eprintln!("no picture: {problem}")).ok()
}

fn value<'a>(address: &'a Uri, name: &str) -> Option<&'a str> {
    let pairs = address.query()?.split('&').filter_map(|pair| pair.split_once('='));
    pairs.into_iter().find(|(key, _)| *key == name).map(|(_, value)| value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_value_is_read_from_the_address() {
        let address: Uri = "http://picture.localhost/moment?seconds=12.5&again=1".parse().unwrap();
        assert_eq!(value(&address, "seconds"), Some("12.5"));
        assert_eq!(value(&address, "film"), None);
    }
}
