//! A whole visit over a real connection, as the phone makes it.

use std::sync::Mutex;

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};

use super::*;
use crate::phone::scene::Scene;
use crate::phone::trial_phone::Phone;

/// Larger than one piece, as a picture is.
const PICTURE: usize = 50_000;

#[derive(Default)]
struct Trial {
    orders: Mutex<Vec<Order>>,
}

impl House for Trial {
    fn order(&self, order: Order) {
        self.orders.lock().unwrap().push(order);
    }
    fn picture(&self, _place: Place) -> Making {
        Box::pin(async { Some(vec![7; PICTURE]) })
    }
    fn phones_changed(&self) {}
}

struct Scenery {
    door: Door,
    phones: Arc<Phones>,
    house: Arc<Trial>,
}

async fn scenery() -> Scenery {
    let (house, phones) = (Arc::new(Trial::default()), Arc::new(Phones::default()));
    let door = Door::open(Home::of_this_pc(), house.clone(), phones.clone()).await.unwrap();
    Scenery { door, phones, house }
}

const HELLO: &str = r#"{"kind":"hello","device":"android"}"#;
const PLAY: &str = r#"{"kind":"order","order":{"kind":"togglePlaying"}}"#;
const MOMENT: &str = r#"{"kind":"picture","place":{"kind":"moment","seconds":1}}"#;
const FILM: &str = r#"{"language":"en","theme":"longtake","accent":"theme","skipSeconds":10,
    "volume":50,"isMuted":false,"isFullscreen":false,"history":[],"film":{"title":"Spring",
    "position":1,"duration":9,"speed":1,"isPaused":false,"isWaiting":false,"skippable":null,
    "hasPrevious":false,"hasNext":false,"sounds":[],"subtitles":[],"subtitleDelay":0,
    "subtitleSize":null,"queue":[]}}"#;

fn pass_in(welcome: &[u8]) -> Vec<u8> {
    let value: serde_json::Value = serde_json::from_slice(&welcome[1..]).unwrap();
    URL_SAFE_NO_PAD.decode(value["pass"].as_str().unwrap()).unwrap()
}

#[tokio::test]
async fn a_phone_comes_in_by_the_code_and_back_by_its_own_pass() {
    let Scenery { door, phones, house } = scenery().await;
    let code = phones.offer().unwrap().bytes();
    let mut phone = Phone::greet(&door.bytes, &code).await;
    phone.say(HELLO);
    let pass = pass_in(&phone.hear().await.unwrap());
    assert!(String::from_utf8(phone.hear().await.unwrap()).unwrap().contains("scene"));
    phone.say(PLAY);
    phone.say(MOMENT);
    assert_eq!(phone.hear().await.unwrap(), b"p", "no film is open, so there is no picture");
    assert_eq!(*house.orders.lock().unwrap(), [Order::TogglePlaying]);
    phones.tell(serde_json::from_str::<Scene>(FILM).unwrap());
    assert!(phone.hear().await.is_some(), "what changes is told");
    phone.say(MOMENT);
    assert_eq!(phone.hear().await.unwrap().len(), 1 + PICTURE, "it comes whole");

    assert!(Phone::greet(&door.bytes, &code).await.is_over, "the code is used up");
    let mut again = Phone::greet(&door.bytes, &pass).await;
    again.say(HELLO);
    assert!(again.hear().await.is_some(), "it is known");
    assert!(phone.hear().await.is_none() && phone.is_over, "and its former connection ends");
    phones.remove(1);
    assert!(again.hear().await.is_none() && again.is_over, "until it is removed");
    assert!(Phone::greet(&door.bytes, &pass).await.is_over);
}

#[tokio::test]
async fn whoever_does_not_know_the_key_gets_nowhere() {
    let Scenery { door, phones, house } = scenery().await;
    let right = phones.offer().unwrap().bytes();
    let mut wrong = right.clone();
    *wrong.last_mut().unwrap() ^= 1;
    assert!(Phone::greet(&door.bytes, &wrong).await.channel.is_none());
    let mut phone = Phone::greet(&door.bytes, &right).await;
    phone.say_openly(HELLO.as_bytes());
    assert!(phone.hear().await.is_none(), "words that are not encrypted");
    let mut phone = Phone::greet(&door.bytes, &right).await;
    phone.say(PLAY);
    assert!(phone.hear().await.is_none(), "an order before it has said hello");
    assert!(phones.list().is_empty());
    assert!(house.orders.lock().unwrap().is_empty());
}

#[tokio::test]
async fn a_word_that_is_not_listed_ends_it() {
    let Scenery { door, phones, house: _house } = scenery().await;
    let mut phone = Phone::greet(&door.bytes, &phones.offer().unwrap().bytes()).await;
    phone.say(HELLO);
    phone.hear_welcome().await;
    phone.say(r#"{"kind":"command","command":["quit"]}"#);
    assert!(phone.hear().await.is_none() && !phone.is_over);
}

#[tokio::test]
async fn everybody_goes_when_the_door_closes() {
    let Scenery { door, phones, house: _house } = scenery().await;
    let bytes = door.bytes.clone();
    let mut phone = Phone::greet(&bytes, &phones.offer().unwrap().bytes()).await;
    phone.say(HELLO);
    phone.hear_welcome().await;
    drop(door);
    assert!(phone.hear().await.is_none());
    assert!(phone.is_over, "it does not try to come back");
    assert!(Phone::knock(&bytes).await.is_none(), "and nobody is there any more");
}

/// Changes one byte of what the code says of the door.
fn changed(door: &[u8], place: usize) -> Vec<u8> {
    let mut door = door.to_vec();
    door[place] ^= 1;
    door
}

#[tokio::test]
async fn without_the_secret_nobody_is_there() {
    const IN_THE_SECRET: usize = 6;
    let Scenery { door, phones: _phones, house: _house } = scenery().await;
    assert!(Phone::knock(&changed(&door.bytes, IN_THE_SECRET)).await.is_none());

    let port = u16::from_be_bytes([door.bytes[4], door.bytes[5]]);
    let stranger = UdpSocket::bind("127.0.0.1:0").await.unwrap();
    for words in [&b"GET / HTTP/1.1\r\n\r\n"[..], &[0; 20], &[22; 200], &[]] {
        stranger.send_to(words, ("127.0.0.1", port)).await.unwrap();
    }
    let answer = timeout(10 * PAUSE, stranger.recv_from(&mut [0; LARGEST])).await;
    assert!(answer.is_err(), "not even a refusal");
}

/// A browser that slept goes on where it was. Without an answer it begins anew.
#[tokio::test]
async fn a_connection_that_has_ended_is_not_answered() {
    let Scenery { door, phones: _phones, house: _house } = scenery().await;
    let port = u16::from_be_bytes([door.bytes[4], door.bytes[5]]);
    let browser = UdpSocket::bind("127.0.0.1:0").await.unwrap();
    let words = Phone::first_words(&door.bytes).await;
    let mut room = [0; LARGEST];
    browser.send_to(&words, ("127.0.0.1", port)).await.unwrap();
    assert!(timeout(10 * PAUSE, browser.recv_from(&mut room)).await.is_ok());
    sleep(shipped().greeting() + 2 * PAUSE).await;
    while timeout(PAUSE, browser.recv_from(&mut room)).await.is_ok() {}
    browser.send_to(&words, ("127.0.0.1", port)).await.unwrap();
    assert!(timeout(10 * PAUSE, browser.recv_from(&mut room)).await.is_err());
}

#[tokio::test]
async fn a_phone_refuses_another_pc_in_the_place_of_this_one() {
    let Scenery { door, phones: _phones, house: _house } = scenery().await;
    let last = door.bytes.len() - 1;
    assert!(Phone::knock(&changed(&door.bytes, last)).await.is_none());
    assert!(Phone::knock(&door.bytes).await.is_some());
}

/// For `testing/phoneDoor.mjs`, whose browser takes the place of the phone. It says what it hears,
/// makes a new code for each line that it reads, and ends with the last one.
#[tokio::test]
#[ignore = "waits for a browser"]
async fn a_browser_visits() {
    let Scenery { door, phones, house } = scenery().await;
    phones.tell(serde_json::from_str::<Scene>(FILM).unwrap());
    let (said, mut wishes) = mpsc::unbounded_channel();
    std::thread::spawn(move || {
        std::io::stdin().lines().map_while(Result::ok).try_for_each(|line| said.send(line))
    });
    while let Some(wish) = wishes.recv().await {
        match wish.as_str() {
            "code" => {
                let pass = phones.offer().unwrap().bytes();
                let code = [&[shipped().version], &door.bytes[..], &pass].concat();
                println!("code {}", URL_SAFE_NO_PAD.encode(code));
            }
            "orders" => println!("orders {:?}", house.orders.lock().unwrap()),
            "remove" => phones.remove(1),
            _ => break,
        }
    }
    drop(door);
    sleep(shipped().greeting()).await;
}
