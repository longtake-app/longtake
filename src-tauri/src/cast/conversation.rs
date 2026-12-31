//! What is said to a television to play a film, and what its answers mean.

use std::sync::mpsc::{Receiver as Orders, TryRecvError};
use std::time::Instant;

use serde::Serialize;
use serde_json::{json, Value};

use super::configuration::CastConfiguration;
use super::link::Link;
use super::messages::Message;

const TELEVISION: &str = "receiver-0";
const CONNECTION: &str = "urn:x-cast:com.google.cast.tp.connection";
const HEARTBEAT: &str = "urn:x-cast:com.google.cast.tp.heartbeat";
const PROGRAMS: &str = "urn:x-cast:com.google.cast.receiver";
const MEDIA: &str = "urn:x-cast:com.google.cast.media";

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Order {
    Play,
    Pause,
    Seek(f64),
    Stop,
}

/// Where a film is to be had from a given second on.
#[derive(Clone, Debug, PartialEq)]
pub struct Source {
    pub address: String,
    pub kind: String,
    /// The second of the film with which it begins: a converted one begins where it was asked for.
    pub begins_at: f64,
}

pub struct Film {
    pub title: String,
    pub duration: f64,
    /// A film as it is can be moved in; a converted one is converted anew from there.
    pub can_seek: bool,
    pub source: Box<dyn Fn(f64) -> Source + Send>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CastNews {
    pub is_paused: bool,
    pub is_waiting: bool,
    pub position: f64,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Ending {
    /// Seen to its end.
    Finished,
    /// Here or on the television.
    Stopped,
}

pub struct Conversation<'a> {
    link: Link,
    film: Film,
    source: Source,
    configuration: &'a CastConfiguration,
    request: u64,
    /// The program on the television that plays, once it is there.
    player: Option<String>,
    /// What that program calls this film, once it has it.
    showing: Option<i64>,
    /// What it called the part before. News of that one come late and mean nothing.
    replaced: Option<i64>,
    position: f64,
}

impl<'a> Conversation<'a> {
    pub fn new(
        link: Link,
        film: Film,
        position: f64,
        configuration: &'a CastConfiguration,
    ) -> Self {
        let source = (film.source)(position);
        Self {
            link,
            film,
            source,
            configuration,
            request: 0,
            player: None,
            showing: None,
            replaced: None,
            position,
        }
    }

    pub fn hold(
        mut self,
        orders: &Orders<Order>,
        tell: &dyn Fn(CastNews),
    ) -> Result<Ending, String> {
        self.link.say(TELEVISION, CONNECTION, &json!({ "type": "CONNECT" }))?;
        self.ask(PROGRAMS, json!({ "type": "LAUNCH", "appId": self.configuration.application }))?;
        let (mut heard, mut beat, mut asked) = (Instant::now(), Instant::now(), Instant::now());
        loop {
            if let Some(message) = self.link.hear()? {
                heard = Instant::now();
                if let Some(ending) = self.understand(&message, tell)? {
                    return Ok(ending);
                }
            }
            match orders.try_recv() {
                Ok(Order::Stop) | Err(TryRecvError::Disconnected) => {
                    self.ask(PROGRAMS, json!({ "type": "STOP" }))?;
                    return Ok(Ending::Stopped);
                }
                Ok(order) => self.follow(order)?,
                Err(TryRecvError::Empty) => {}
            }
            if beat.elapsed() > self.configuration.heartbeat() {
                beat = Instant::now();
                self.link.say(TELEVISION, HEARTBEAT, &json!({ "type": "PING" }))?;
            }
            if self.showing.is_some() && asked.elapsed() > self.configuration.status() {
                asked = Instant::now();
                self.ask(MEDIA, json!({ "type": "GET_STATUS" }))?;
            }
            if heard.elapsed() > self.configuration.silence() {
                return Err("the television does not answer".to_string());
            }
        }
    }

    fn ask(&mut self, subject: &str, mut content: Value) -> Result<(), String> {
        self.request += 1;
        content["requestId"] = self.request.into();
        let to = if subject == MEDIA { self.player.as_deref() } else { None };
        self.link.say(to.unwrap_or(TELEVISION), subject, &content)
    }

    fn follow(&mut self, order: Order) -> Result<(), String> {
        let Some(showing) = self.showing else { return Ok(()) };
        match order {
            Order::Play => self.ask(MEDIA, json!({ "type": "PLAY", "mediaSessionId": showing })),
            Order::Pause => self.ask(MEDIA, json!({ "type": "PAUSE", "mediaSessionId": showing })),
            Order::Seek(position) if self.film.can_seek => {
                self.position = position;
                let content =
                    json!({ "type": "SEEK", "mediaSessionId": showing, "currentTime": position });
                self.ask(MEDIA, content)
            }
            Order::Seek(position) => {
                self.position = position;
                self.source = (self.film.source)(position);
                self.replaced = self.showing.take();
                self.load()
            }
            Order::Stop => Ok(()),
        }
    }

    fn load(&mut self) -> Result<(), String> {
        let Source { address, kind, begins_at } = self.source.clone();
        let content = json!({
            "type": "LOAD",
            "autoplay": true,
            "currentTime": self.position - begins_at,
            "media": {
                "contentId": address,
                "contentType": kind,
                "streamType": "BUFFERED",
                "duration": self.film.duration - begins_at,
                "metadata": { "metadataType": 0, "title": self.film.title },
            },
        });
        self.ask(MEDIA, content)
    }

    fn understand(
        &mut self,
        message: &Message,
        tell: &dyn Fn(CastNews),
    ) -> Result<Option<Ending>, String> {
        let content: Value = serde_json::from_str(&message.content).unwrap_or_default();
        match content["type"].as_str().unwrap_or_default() {
            "PING" => {
                self.link.say(&message.source, HEARTBEAT, &json!({ "type": "PONG" }))?;
                Ok(None)
            }
            "RECEIVER_STATUS" => self.meet_player(&content),
            "LAUNCH_ERROR" => Err("the television cannot start its player".to_string()),
            "LOAD_FAILED" | "LOAD_CANCELLED" if self.showing.is_none() => {
                Err("the television cannot play this film".to_string())
            }
            "MEDIA_STATUS" => Ok(self.learn(&content["status"][0], tell)),
            "CLOSE" if Some(&message.source) == self.player.as_ref() => Ok(Some(Ending::Stopped)),
            _ => Ok(None),
        }
    }

    fn meet_player(&mut self, content: &Value) -> Result<Option<Ending>, String> {
        let mut programs = content["status"]["applications"].as_array().into_iter().flatten();
        let ours = programs.find(|each| each["appId"] == self.configuration.application.as_str());
        let player = ours.and_then(|each| each["transportId"].as_str()).map(str::to_string);
        match (player, &self.player) {
            (Some(player), None) => {
                self.link.say(&player, CONNECTION, &json!({ "type": "CONNECT" }))?;
                self.player = Some(player);
                self.load()?;
                Ok(None)
            }
            // Somebody put something else on the television.
            (None, Some(_)) => Ok(Some(Ending::Stopped)),
            _ => Ok(None),
        }
    }

    fn learn(&mut self, status: &Value, tell: &dyn Fn(CastNews)) -> Option<Ending> {
        let state = status["playerState"].as_str()?;
        let name = status["mediaSessionId"].as_i64();
        if name.is_some() && name == self.replaced {
            return None;
        }
        if state == "IDLE" {
            // Before the first picture, and between two parts of a converted film, it idles too.
            self.showing?;
            return match status["idleReason"].as_str() {
                Some("FINISHED") => Some(Ending::Finished),
                Some("CANCELLED") => Some(Ending::Stopped),
                _ => None,
            };
        }
        self.showing = name.or(self.showing);
        if let Some(seconds) = status["currentTime"].as_f64() {
            self.position = self.source.begins_at + seconds;
        }
        tell(CastNews {
            is_paused: state == "PAUSED",
            is_waiting: state == "BUFFERING" || state == "LOADING",
            position: self.position,
        });
        None
    }
}

#[cfg(test)]
#[path = "conversation_tests.rs"]
mod tests;
