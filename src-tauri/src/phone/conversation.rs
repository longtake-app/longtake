//! One phone that is connected: it proves itself, then it asks and is told.

use std::time::Instant;

use futures_util::{SinkExt, StreamExt};
use serde::Serialize;
use tokio::net::TcpStream;
use tokio::sync::mpsc;
use tokio::time::{interval, timeout};
use tokio_tungstenite::tungstenite::protocol::frame::coding::CloseCode;
use tokio_tungstenite::tungstenite::protocol::{CloseFrame, Role, WebSocketConfig};
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::WebSocketStream;

use super::channel::{random, Channel, Greeting, Identifier, Key, Salt};
use super::configuration::shipped;
use super::door::Visit;
use super::guests::{Pass, Standing};
use super::phones::written;
use super::words::{self, Device, Place, Word};

/// Tells the page that it has to be paired anew, and that trying again is of no use.
const UNKNOWN: u16 = 4401;
const WORDS: u8 = b'w';
const PICTURE: u8 = b'p';

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Said<'a, Content: Serialize> {
    /// The pass with which the phone comes back after its screen was off.
    Welcome {
        pass: String,
    },
    Scene {
        scene: &'a Content,
    },
}

struct Line {
    socket: WebSocketStream<TcpStream>,
    channel: Channel,
}

impl Line {
    async fn say(&mut self, kind: u8, content: &[u8]) -> Option<()> {
        let sealed = self.channel.seal(&[&[kind], content].concat())?;
        // Whoever does not take what is said is gone, or wants to keep the program busy.
        let sending = self.socket.send(Message::binary(sealed));
        timeout(shipped().greeting(), sending).await.ok()?.ok()
    }

    async fn tell(&mut self, said: &Said<'_, impl Serialize>) -> Option<()> {
        let content = serde_json::to_vec(said).ok()?;
        self.say(WORDS, &content).await
    }
}

/// So many at once and so many in a second, and a phone that says more is let go.
struct Patience {
    left: f64,
    since: Instant,
}

impl Patience {
    fn new() -> Self {
        Self { left: shipped().words_at_once, since: Instant::now() }
    }

    fn bears(&mut self, now: Instant) -> bool {
        let gained = (now - self.since).as_secs_f64() * shipped().words_per_second;
        self.left = (self.left + gained).min(shipped().words_at_once) - 1.0;
        self.since = now;
        self.left >= 0.0
    }
}

pub async fn hold(stream: TcpStream, visit: Visit) {
    let longest = Some(shipped().longest_word);
    let limits = WebSocketConfig::default().max_message_size(longest).max_frame_size(longest);
    let mut socket = WebSocketStream::from_raw_socket(stream, Role::Server, Some(limits)).await;
    let (channel, identifier, standing, device) = match meet(&mut socket, &visit).await {
        Ok(met) => met,
        Err(refusal) => {
            return part(&mut socket, matches!(refusal, Refusal::Unknown)).await;
        }
    };
    let mut line = Line { socket, channel };
    let number = match standing {
        Standing::Known(number) => number,
        Standing::Offered => {
            let admitted = visit.phones.admit(&identifier, device);
            let Some((number, pass)) = admitted else { return };
            if line.tell(&welcome(&pass)).await.is_none() {
                visit.phones.remove(number);
                visit.house.phones_changed();
                return;
            }
            number
        }
    };
    let Some(connection) = visit.phones.arrive(number) else { return };
    visit.house.phones_changed();
    talk(&mut line, &visit, number, connection).await;
    // Removed, or here a second time, or nobody is wanted any more: coming back is of no use.
    let is_closed = visit.is_open.has_changed().is_err();
    let is_over = is_closed || !visit.phones.is_held(number, connection);
    visit.phones.leave(number, connection);
    visit.house.phones_changed();
    part(&mut line.socket, is_over).await;
}

/// A phone that is told that it is over asks for a new code. Any other one tries again.
async fn part(socket: &mut WebSocketStream<TcpStream>, is_over: bool) {
    let frame = is_over.then(|| CloseFrame { code: CloseCode::from(UNKNOWN), reason: "".into() });
    // Whoever hangs up on words that are still on their way may not be heard either.
    let farewell = async {
        socket.close(frame).await.ok()?;
        while let Some(Ok(_)) = socket.next().await {}
        Some(())
    };
    let _ = timeout(shipped().greeting(), farewell).await;
}

fn welcome(pass: &Pass) -> Said<'static, ()> {
    Said::Welcome { pass: written(&pass.bytes()) }
}

enum Refusal {
    /// Its code or its pass is not one that counts.
    Unknown,
    /// It was too slow, or what it said cannot be understood.
    Unheard,
}

/// Both prove that they know the key before anything is believed or given.
async fn meet(
    socket: &mut WebSocketStream<TcpStream>,
    visit: &Visit,
) -> Result<(Channel, Identifier, Standing, Device), Refusal> {
    let first = hear(socket).await.ok_or(Refusal::Unheard)?;
    let greeting = Greeting::read(&first, shipped().version).ok_or(Refusal::Unknown)?;
    let found = visit.phones.find(&greeting.identifier).ok_or(Refusal::Unknown)?;
    let proven = prove(socket, &greeting, &found.0).await.ok_or(Refusal::Unheard)?;
    Ok((proven.0, greeting.identifier, found.1, proven.1))
}

async fn prove(
    socket: &mut WebSocketStream<TcpStream>,
    greeting: &Greeting,
    key: &Key,
) -> Option<(Channel, Device)> {
    let ours: Salt = random().ok()?;
    let mut channel = Channel::new(key, greeting, &ours)?;
    let proof = channel.seal(&[])?;
    let answer = Message::binary([&ours[..], &proof].concat());
    timeout(shipped().greeting(), socket.send(answer)).await.ok()?.ok()?;
    let first = channel.open(&hear(socket).await?)?;
    match words::read(&first)? {
        Word::Hello { device } => Some((channel, device)),
        _ => None,
    }
}

async fn hear(socket: &mut WebSocketStream<TcpStream>) -> Option<Vec<u8>> {
    match timeout(shipped().greeting(), socket.next()).await.ok()??.ok()? {
        Message::Binary(bytes) => Some(bytes.to_vec()),
        _ => None,
    }
}

/// Until the phone goes, is removed, says something it cannot know, or the door closes.
async fn talk(line: &mut Line, visit: &Visit, number: u32, connection: u64) -> Option<()> {
    let mut is_open = visit.is_open.clone();
    let mut scene = visit.phones.scene();
    let mut changes = visit.phones.changes();
    let mut pings = interval(shipped().ping());
    let (made, mut pictures) = mpsc::channel::<Vec<u8>>(1);
    let mut is_making = false;
    let mut patience = Patience::new();
    let mut heard = Instant::now();
    scene.mark_changed();
    loop {
        tokio::select! {
            _ = is_open.changed() => return None,
            _ = changes.changed() => {
                visit.phones.is_held(number, connection).then_some(())?;
            }
            changed = scene.changed() => {
                changed.ok()?;
                let shown = scene.borrow_and_update().clone();
                line.tell(&Said::Scene { scene: &*shown }).await?;
            }
            picture = pictures.recv() => {
                is_making = false;
                line.say(PICTURE, &picture?).await?;
            }
            _ = pings.tick() => {
                if heard.elapsed() > shipped().silence() {
                    return None;
                }
                let ping = line.socket.send(Message::Ping(Vec::new().into()));
                timeout(shipped().greeting(), ping).await.ok()?.ok()?;
            }
            message = line.socket.next() => {
                heard = Instant::now();
                patience.bears(heard).then_some(())?;
                let sealed = match message?.ok()? {
                    Message::Binary(sealed) => sealed,
                    Message::Ping(_) | Message::Pong(_) => continue,
                    _ => return None,
                };
                match words::read(&line.channel.open(&sealed)?)? {
                    Word::Hello { .. } => return None,
                    Word::Order { order } => visit.house.order(order),
                    Word::Picture { place } if !is_making && is_shown(visit, &place) => {
                        is_making = true;
                        let (making, made) = (visit.house.picture(place), made.clone());
                        // Nothing is an answer too: the phone waits for one before it asks again.
                        tokio::spawn(async move {
                            let _ = made.send(making.await.unwrap_or_default()).await;
                        });
                    }
                    // Of something else by now, which happens when a film has just ended.
                    Word::Picture { .. } => line.say(PICTURE, &[]).await?,
                }
            }
        }
    }
}

/// Pictures only of what the phone has before it.
fn is_shown(visit: &Visit, place: &Place) -> bool {
    let scene = visit.phones.scene();
    let scene = scene.borrow();
    match place {
        Place::Moment { .. } => scene.has_film(),
        Place::History { identifier } => scene.lists(identifier),
    }
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use super::*;

    #[test]
    fn patience_runs_out_and_comes_back() {
        let mut patience = Patience::new();
        let now = Instant::now();
        let borne = (0..1000).take_while(|_| patience.bears(now)).count();
        assert_eq!(borne, shipped().words_at_once as usize);
        assert!(patience.bears(now + Duration::from_secs(1)));
    }
}
