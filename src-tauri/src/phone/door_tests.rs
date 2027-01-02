//! A whole visit over a real connection, as the phone makes it.

use std::sync::Mutex;

use futures_util::{SinkExt, StreamExt};
use tokio::io::AsyncReadExt;
use tokio_tungstenite::tungstenite::handshake::client::generate_key;
use tokio_tungstenite::tungstenite::protocol::Role;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::WebSocketStream;

use super::*;
use crate::phone::channel::{Channel, Greeting, IDENTIFIER, KEY, SALT};
use crate::phone::scene::Scene;

#[derive(Default)]
struct Trial {
    orders: Mutex<Vec<Order>>,
}

impl House for Trial {
    fn file(&self, name: &str) -> Option<Vec<u8>> {
        (name == pages::PAGE).then(|| b"<p>phone</p>".to_vec())
    }
    fn order(&self, order: Order) {
        self.orders.lock().unwrap().push(order);
    }
    fn picture(&self, _place: Place) -> BoxFuture<'static, Option<Vec<u8>>> {
        Box::pin(async { Some(b"picture".to_vec()) })
    }
    fn phones_changed(&self) {}
}

struct Scenery {
    own: String,
    phones: Arc<Phones>,
    house: Arc<Trial>,
    _is_open: watch::Sender<()>,
}

/// The door without the question who is a neighbour: a test only reaches its own PC.
async fn scenery() -> Scenery {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let own = listener.local_addr().unwrap().to_string();
    let (house, phones) = (Arc::new(Trial::default()), Arc::new(Phones::default()));
    let (sender, is_open) = watch::channel(());
    let visit = Visit { house: house.clone(), phones: phones.clone(), is_open, own: own.clone() };
    tokio::spawn(async move {
        while let Ok((visitor, _)) = listener.accept().await {
            tokio::spawn(receive(visitor, visit.clone()));
        }
    });
    Scenery { own, phones, house, _is_open: sender }
}

async fn ask(own: &str, request: String) -> String {
    let mut stream = TcpStream::connect(own).await.unwrap();
    stream.write_all(request.as_bytes()).await.unwrap();
    let mut answer = String::new();
    let _ = stream.read_to_string(&mut answer).await;
    answer
}

fn knock(host: &str, origin: &str) -> String {
    let random = generate_key();
    format!(
        "GET /talk HTTP/1.1\r\nHost: {host}\r\nOrigin: {origin}\r\nUpgrade: websocket\r\n\
         Connection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: {random}\r\n\r\n"
    )
}

struct Phone {
    socket: WebSocketStream<TcpStream>,
    channel: Option<Channel>,
    /// It was told that only a new code lets it in again.
    is_over: bool,
}

impl Phone {
    async fn greet(own: &str, pass: &[u8]) -> Self {
        let mut stream = TcpStream::connect(own).await.unwrap();
        stream.write_all(knock(own, &format!("http://{own}")).as_bytes()).await.unwrap();
        let mut head = Vec::new();
        while !head.ends_with(b"\r\n\r\n") {
            head.push(stream.read_u8().await.unwrap());
        }
        assert!(head.starts_with(b"HTTP/1.1 101"));
        let mut socket = WebSocketStream::from_raw_socket(stream, Role::Client, None).await;
        let (identifier, key) = pass.split_at(IDENTIFIER);
        let salt = [5; SALT];
        let greeting = [&[shipped().version][..], identifier, &salt].concat();
        socket.send(Message::binary(greeting)).await.unwrap();
        let channel = match socket.next().await {
            Some(Ok(Message::Binary(answer))) => {
                let (ours, proof) = answer.split_at(SALT);
                let greeting = Greeting { identifier: identifier.try_into().unwrap(), salt };
                let key: [u8; KEY] = key.try_into().unwrap();
                let channel = Channel::new(&key, &greeting, ours.try_into().unwrap());
                let mut channel = channel.unwrap().turned();
                channel.open(proof).map(|_| channel)
            }
            _ => None,
        };
        Self { socket, channel, is_over: false }
    }

    async fn say(&mut self, words: &str) {
        let sealed = self.channel.as_mut().unwrap().seal(words.as_bytes()).unwrap();
        let _ = self.socket.send(Message::binary(sealed)).await;
    }

    async fn hear(&mut self) -> Option<Vec<u8>> {
        loop {
            match self.socket.next().await?.ok()? {
                Message::Binary(sealed) => return self.channel.as_mut()?.open(&sealed),
                Message::Close(frame) => {
                    self.is_over = frame.is_some_and(|frame| u16::from(frame.code) == OVER);
                    return None;
                }
                _ => {}
            }
        }
    }

    /// Its own pass and the first scene.
    async fn hear_welcome(&mut self) {
        for _ in 0..2 {
            self.hear().await.unwrap();
        }
    }
}

const OVER: u16 = 4401;
const HELLO: &str = r#"{"kind":"hello","device":"android"}"#;
const PLAY: &str = r#"{"kind":"order","order":{"kind":"togglePlaying"}}"#;
const MOMENT: &str = r#"{"kind":"picture","place":{"kind":"moment","seconds":1}}"#;

fn pass_in(welcome: &[u8]) -> Vec<u8> {
    use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
    let value: serde_json::Value = serde_json::from_slice(&welcome[1..]).unwrap();
    URL_SAFE_NO_PAD.decode(value["pass"].as_str().unwrap()).unwrap()
}

#[tokio::test]
async fn a_phone_comes_in_by_the_code_and_back_by_its_own_pass() {
    let scenery = scenery().await;
    let code = scenery.phones.offer().unwrap().bytes();
    let mut phone = Phone::greet(&scenery.own, &code).await;
    phone.say(HELLO).await;
    let pass = pass_in(&phone.hear().await.unwrap());
    assert!(String::from_utf8(phone.hear().await.unwrap()).unwrap().contains("scene"));
    phone.say(PLAY).await;
    phone.say(MOMENT).await;
    assert_eq!(phone.hear().await.unwrap(), b"p", "no film is open, so there is no picture");
    assert_eq!(*scenery.house.orders.lock().unwrap(), [Order::TogglePlaying]);
    scenery.phones.tell(Scene::default());
    assert!(phone.hear().await.is_some(), "what changes is told");

    assert!(Phone::greet(&scenery.own, &code).await.channel.is_none(), "the code is used up");
    let mut again = Phone::greet(&scenery.own, &pass).await;
    again.say(HELLO).await;
    assert!(again.hear().await.is_some(), "it is known");
    let words = phone.hear().await;
    assert!(words.is_none() && phone.is_over, "and its former connection ends: {words:?}");
    scenery.phones.remove(1);
    assert!(again.hear().await.is_none() && again.is_over, "until it is removed");
    assert!(Phone::greet(&scenery.own, &pass).await.channel.is_none());
}

#[tokio::test]
async fn whoever_does_not_know_the_key_gets_nowhere() {
    let scenery = scenery().await;
    let right = scenery.phones.offer().unwrap().bytes();
    let mut wrong = right.clone();
    *wrong.last_mut().unwrap() ^= 1;
    assert!(Phone::greet(&scenery.own, &wrong).await.channel.is_none());
    let mut phone = Phone::greet(&scenery.own, &right).await;
    phone.socket.send(Message::binary(HELLO.as_bytes().to_vec())).await.unwrap();
    assert!(phone.hear().await.is_none(), "words that are not encrypted");
    let mut phone = Phone::greet(&scenery.own, &right).await;
    phone.say(PLAY).await;
    assert!(phone.hear().await.is_none(), "an order before it has said hello");
    assert!(scenery.phones.list().is_empty());
    assert!(scenery.house.orders.lock().unwrap().is_empty());
}

#[tokio::test]
async fn a_word_that_is_not_listed_ends_it() {
    let scenery = scenery().await;
    let code = scenery.phones.offer().unwrap().bytes();
    let mut phone = Phone::greet(&scenery.own, &code).await;
    phone.say(HELLO).await;
    phone.hear_welcome().await;
    phone.say(r#"{"kind":"command","command":["quit"]}"#).await;
    assert!(phone.hear().await.is_none() && !phone.is_over);
}

#[tokio::test]
async fn everybody_goes_when_the_door_closes() {
    let Scenery { own, phones, house: _house, _is_open } = scenery().await;
    let mut phone = Phone::greet(&own, &phones.offer().unwrap().bytes()).await;
    phone.say(HELLO).await;
    phone.hear_welcome().await;
    drop(_is_open);
    assert!(phone.hear().await.is_none());
    assert!(phone.is_over, "it does not try to come back");
}

#[tokio::test]
async fn the_page_is_given_to_its_own_address_only() {
    let scenery = scenery().await;
    let own = &scenery.own;
    let page = ask(own, format!("GET / HTTP/1.1\r\nHost: {own}\r\n\r\n")).await;
    assert!(page.starts_with("HTTP/1.1 200 OK") && page.ends_with("<p>phone</p>"));
    assert!(page.contains("default-src 'none'"));
    let other = ask(own, "GET / HTTP/1.1\r\nHost: evil.example\r\n\r\n".into()).await;
    assert_eq!(other, "", "a name that somebody else gave this address");
    let file = ask(own, format!("GET /index.html HTTP/1.1\r\nHost: {own}\r\n\r\n")).await;
    assert!(file.starts_with("HTTP/1.1 404"));
}

#[tokio::test]
async fn another_website_cannot_talk() {
    let scenery = scenery().await;
    let own = &scenery.own;
    assert_eq!(ask(own, knock(own, "https://evil.example")).await, "");
    assert_eq!(ask(own, knock(own, "null")).await, "");
    assert_eq!(ask(own, knock("evil.example", "http://evil.example")).await, "");
}
