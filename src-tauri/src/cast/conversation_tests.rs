use std::net::{TcpListener, TcpStream};
use std::sync::mpsc::{channel, Sender};
use std::sync::Mutex;
use std::thread::JoinHandle;
use std::time::Duration;

use super::super::configuration::shipped;
use super::*;

const WAIT: Duration = Duration::from_millis(50);

/// A television as far as this program can tell. It writes down what it was asked.
struct Television {
    link: Link,
    asked: Vec<Value>,
}

impl Television {
    fn answer(&mut self, content: Value) {
        self.link.say("sender-longtake", MEDIA, &content).unwrap();
    }

    fn wait_for(&mut self, kind: &str) -> Value {
        for _ in 0..100 {
            let Some(message) = self.link.hear().unwrap() else { continue };
            let content: Value = serde_json::from_str(&message.content).unwrap();
            self.asked.push(content.clone());
            if content["type"] == kind {
                return content;
            }
        }
        panic!("nobody said {kind}: {:?}", self.asked);
    }

    fn start_player(&mut self) {
        self.wait_for("LAUNCH");
        let program = json!({ "appId": shipped().application, "transportId": "player-1" });
        self.answer(json!({
            "type": "RECEIVER_STATUS",
            "status": { "applications": [program] },
        }));
    }

    fn show(&mut self, state: &str, seconds: f64) {
        self.show_part(7, state, seconds);
    }

    fn show_part(&mut self, name: i64, state: &str, seconds: f64) {
        self.answer(json!({
            "type": "MEDIA_STATUS",
            "status": [{ "mediaSessionId": name, "playerState": state, "currentTime": seconds }],
        }));
    }
}

fn film(can_seek: bool) -> Film {
    let source = move |position: f64| Source {
        address: format!("http://pc/film?start={position}"),
        kind: "video/mp4".into(),
        begins_at: if can_seek { 0.0 } else { position },
    };
    Film { title: "Show - 01".into(), duration: 100.0, can_seek, source: Box::new(source) }
}

type Talk = JoinHandle<(Result<Ending, String>, Vec<CastNews>)>;

fn begin(can_seek: bool, position: f64) -> (Television, Sender<Order>, Talk) {
    let door = TcpListener::bind("127.0.0.1:0").unwrap();
    let ours = TcpStream::connect(door.local_addr().unwrap()).unwrap();
    let (theirs, _) = door.accept().unwrap();
    for line in [&ours, &theirs] {
        line.set_read_timeout(Some(WAIT)).unwrap();
    }
    let (sender, orders) = channel();
    let talk = std::thread::spawn(move || {
        let news = Mutex::new(Vec::new());
        let tell = |told: CastNews| news.lock().unwrap().push(told);
        let talk = Conversation::new(Link::over(ours), film(can_seek), position, shipped());
        let ending = talk.hold(&orders, &tell);
        (ending, news.into_inner().unwrap())
    });
    (Television { link: Link::over(theirs), asked: Vec::new() }, sender, talk)
}

#[test]
fn a_film_is_played_paused_moved_in_and_seen_to_its_end() {
    let (mut television, orders, talk) = begin(true, 30.0);
    television.start_player();
    let loaded = television.wait_for("LOAD");
    assert_eq!(loaded["currentTime"], 30.0);
    assert_eq!(loaded["media"]["metadata"]["title"], "Show - 01");
    television.show("PLAYING", 31.0);
    std::thread::sleep(WAIT * 2);
    orders.send(Order::Pause).unwrap();
    assert_eq!(television.wait_for("PAUSE")["mediaSessionId"], 7);
    orders.send(Order::Seek(60.0)).unwrap();
    assert_eq!(television.wait_for("SEEK")["currentTime"], 60.0);
    television.answer(json!({
        "type": "MEDIA_STATUS",
        "status": [{ "playerState": "IDLE", "idleReason": "FINISHED" }],
    }));
    let (ending, news) = talk.join().unwrap();
    assert_eq!(ending, Ok(Ending::Finished));
    assert_eq!(news[0], CastNews { is_paused: false, is_waiting: false, position: 31.0 });
}

#[test]
fn a_converted_film_is_asked_for_anew_where_it_is_moved_to() {
    let (mut television, orders, talk) = begin(false, 10.0);
    television.start_player();
    let first = television.wait_for("LOAD");
    assert_eq!((&first["currentTime"], &first["media"]["duration"]), (&json!(0.0), &json!(90.0)));
    television.show("PLAYING", 2.0);
    std::thread::sleep(WAIT * 2);
    orders.send(Order::Seek(50.0)).unwrap();
    let second = television.wait_for("LOAD");
    assert_eq!(second["media"]["contentId"], "http://pc/film?start=50");
    television.show("PLAYING", 3.0);
    television.show_part(8, "PLAYING", 1.5);
    std::thread::sleep(WAIT * 2);
    orders.send(Order::Stop).unwrap();
    television.wait_for("STOP");
    let (ending, news) = talk.join().unwrap();
    assert_eq!(ending, Ok(Ending::Stopped));
    let positions: Vec<f64> = news.iter().map(|told| told.position).collect();
    assert_eq!(positions, [12.0, 51.5]);
}

#[test]
fn a_television_that_is_taken_for_something_else_is_let_go() {
    let (mut television, _orders, talk) = begin(true, 0.0);
    television.start_player();
    television.wait_for("LOAD");
    television.answer(json!({ "type": "RECEIVER_STATUS", "status": { "applications": [] } }));
    assert_eq!(talk.join().unwrap().0, Ok(Ending::Stopped));
}

#[test]
fn a_film_that_it_cannot_play_is_said_to_be_one() {
    let (mut television, _orders, talk) = begin(true, 0.0);
    television.start_player();
    television.wait_for("LOAD");
    television.answer(json!({ "type": "LOAD_FAILED" }));
    assert!(talk.join().unwrap().0.unwrap_err().contains("cannot play"));
}
