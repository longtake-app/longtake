//! What is written down of a film, and what is not.

use super::*;
use crate::storage::test_folder::TestFolder;
use serde_json::json;

fn news(properties: Value) -> News {
    let properties = properties.as_object().unwrap().clone();
    News { properties, events: Vec::new() }
}

fn film_at(position: f64) -> News {
    news(json!({
        "path": "D:\\film.mkv",
        "media-title": "Film",
        "duration": 1000.0,
        "time-pos": position,
        "pause": false
    }))
}

#[test]
fn the_length_is_known_also_when_mpv_tells_it_before_the_film() {
    let folder = TestFolder::new("history-order");
    let history = History::open(&folder.0, Vec::new());
    let told = [("duration", json!(1000.0)), ("time-pos", json!(600.0))];
    let film = [("path", json!("D:\\film.mkv"))];
    let properties = told.into_iter().chain(film).map(|(name, value)| (name.into(), value));
    history.hear(&News { properties: properties.collect(), events: Vec::new() });
    assert_eq!(history.list()[0].duration, 1000.0);
}

#[test]
fn the_length_is_still_known_when_mpv_ends() {
    let folder = TestFolder::new("history-ending");
    let history = History::open(&folder.0, Vec::new());
    history.hear(&film_at(600.0));
    history.hear(&news(json!({ "duration": null, "time-pos": null })));
    history.save();
    assert_eq!(history.list()[0].duration, 1000.0);
    assert_eq!(history.list()[0].position, 600.0);
}

#[test]
fn a_film_is_kept_once_it_was_watched_for_a_while() {
    let folder = TestFolder::new("history");
    let history = History::open(&folder.0, Vec::new());
    assert_eq!(history.hear(&film_at(5.0)), None);
    assert!(history.list().is_empty());
    assert_eq!(history.hear(&film_at(40.0)), Some(("D:\\film.mkv".to_string(), 40.0)));
    assert_eq!(history.hear(&film_at(41.0)), None, "not with every second");
    assert_eq!(History::open(&folder.0, Vec::new()).list()[0].title, "Film");
}

#[test]
fn a_pause_is_a_moment_for_a_picture() {
    let folder = TestFolder::new("history-pause");
    let history = History::open(&folder.0, Vec::new());
    history.hear(&film_at(40.0));
    let paused = history.hear(&news(json!({ "pause": true, "time-pos": 55.0 })));
    assert_eq!(paused, Some(("D:\\film.mkv".to_string(), 55.0)));
}

#[test]
fn the_end_of_a_film_counts_as_watched() {
    let folder = TestFolder::new("history-end");
    let history = History::open(&folder.0, Vec::new());
    history.hear(&film_at(960.0));
    assert!(history.is_watched());
    assert!(history.list()[0].is_watched);
    history.hear(&news(json!({ "path": "D:\\next.mkv" })));
    assert!(!history.is_watched());
}

#[test]
fn a_forgotten_film_takes_its_picture_with_it() {
    let folder = TestFolder::new("history-forget");
    let history = History::open(&folder.0, Vec::new());
    history.hear(&film_at(40.0));
    history.keep_picture("D:\\film.mkv", b"picture");
    let identifier = history.list()[0].identifier.clone();
    assert!(history.picture(&identifier).is_some());
    history.forget(Some(&identifier));
    assert!(history.list().is_empty() && !history.picture_file(&identifier).exists());
}

#[test]
fn nothing_is_written_down_of_a_folder_that_is_left_out() {
    let folder = TestFolder::new("history-unrecorded");
    let history = History::open(&folder.0, vec!["d:\\".into()]);
    assert_eq!(history.hear(&film_at(40.0)), None, "no picture either");
    history.hear(&news(json!({ "pause": true, "time-pos": 55.0 })));
    history.save();
    assert!(history.is_unrecorded());
    assert!(history.list().is_empty() && !folder.0.join(FILE_NAME).exists());
}

#[test]
fn a_folder_left_out_later_takes_its_films_along() {
    let folder = TestFolder::new("history-left-out");
    let history = History::open(&folder.0, Vec::new());
    history.hear(&film_at(40.0));
    history.keep_picture("D:\\film.mkv", b"picture");
    let identifier = history.list()[0].identifier.clone();
    history.leave_out(vec!["D:\\".into()]);
    assert!(history.list().is_empty(), "at once");
    history.leave_out(Vec::new());
    assert_eq!(history.list().len(), 1, "until the program ends it can be taken back");

    History::open(&folder.0, vec!["D:\\".into()]);
    let later = History::open(&folder.0, Vec::new());
    assert!(later.list().is_empty() && !later.picture_file(&identifier).exists());
}
