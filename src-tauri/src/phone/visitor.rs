//! Carries the words of one browser through its tunnel, in both directions.

use std::collections::VecDeque;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Instant;

use str0m::channel::ChannelId;
use str0m::net::{Protocol, Receive};
use str0m::{Event, Input, Output, Rtc};
use tokio::net::UdpSocket;
use tokio::sync::mpsc;
use tokio::time::{sleep_until, timeout};

use super::configuration::shipped;

/// What stands before each piece that is sent.
const MORE: u8 = 0;
const LAST: u8 = 1;
/// The page has to be paired anew, and trying again is of no use.
const OVER: u8 = 2;
/// So many datagrams may wait. The phone sends again what is lost.
const WAITING: usize = 64;

pub struct Datagram {
    pub from: SocketAddr,
    pub content: Vec<u8>,
}

/// The end of the line that the conversation holds. Whoever lets go of it hangs up.
pub struct Line {
    heard: mpsc::Receiver<Vec<u8>>,
    saying: mpsc::Sender<Said>,
}

enum Said {
    Words(Vec<u8>),
    Over,
}

impl Line {
    pub async fn hear(&mut self) -> Option<Vec<u8>> {
        self.heard.recv().await
    }

    /// Whoever does not take what is said is gone, or wants to keep the program busy.
    pub async fn say(&self, words: Vec<u8>) -> Option<()> {
        self.pass_on(Said::Words(words)).await
    }

    pub async fn say_over(&self) {
        let _ = self.pass_on(Said::Over).await;
    }

    async fn pass_on(&self, said: Said) -> Option<()> {
        timeout(shipped().greeting(), self.saying.send(said)).await.ok()?.ok()
    }
}

pub struct Visitor {
    rtc: Rtc,
    channel: ChannelId,
    socket: Arc<UdpSocket>,
    own: SocketAddr,
    arriving: mpsc::Receiver<Datagram>,
    hearing: mpsc::Sender<Vec<u8>>,
    said: mpsc::Receiver<Said>,
    /// Pieces that the phone has no room for yet.
    pieces: VecDeque<Vec<u8>>,
    is_through: bool,
    is_gone: bool,
}

impl Visitor {
    pub fn new(
        (rtc, channel): (Rtc, ChannelId),
        socket: Arc<UdpSocket>,
        own: SocketAddr,
    ) -> (Self, Line, mpsc::Sender<Datagram>) {
        let (post, arriving) = mpsc::channel(WAITING);
        let (hearing, heard) = mpsc::channel(WAITING);
        let (saying, said) = mpsc::channel(1);
        let pieces = VecDeque::new();
        let (is_through, is_gone) = (false, false);
        let visitor = Self {
            rtc,
            channel,
            socket,
            own,
            arriving,
            hearing,
            said,
            pieces,
            is_through,
            is_gone,
        };
        (visitor, Line { heard, saying }, post)
    }

    /// Until one of both hangs up, or the phone is silent for too long.
    pub async fn carry(mut self) {
        let mut heard = Instant::now();
        loop {
            self.write();
            let Some(next) = self.send().await else { return };
            // Nobody has to wait for a browser that never gets through.
            let patience = if self.is_through { shipped().silence() } else { shipped().greeting() };
            let limit = heard + patience;
            tokio::select! {
                datagram = self.arriving.recv() => {
                    let Some(datagram) = datagram else { return };
                    if self.take(&datagram) && self.is_through {
                        heard = Instant::now();
                    }
                }
                said = self.said.recv(), if self.is_through && self.pieces.is_empty() => {
                    match said {
                        Some(said) => self.cut(said),
                        None => return self.part().await,
                    }
                }
                () = sleep_until(next.min(limit).into()) => {
                    if Instant::now() >= limit {
                        return;
                    }
                    let _ = self.rtc.handle_input(Input::Timeout(Instant::now()));
                }
            }
        }
    }

    fn cut(&mut self, said: Said) {
        let Said::Words(words) = said else { return self.pieces.push_back(vec![OVER]) };
        let count = words.chunks(shipped().piece_bytes).len();
        for (place, piece) in words.chunks(shipped().piece_bytes).enumerate() {
            let mark = if place + 1 == count { LAST } else { MORE };
            self.pieces.push_back([&[mark], piece].concat());
        }
    }

    fn write(&mut self) {
        while let Some(piece) = self.pieces.front() {
            let Some(mut channel) = self.rtc.channel(self.channel) else { return };
            match channel.write(true, piece) {
                Ok(true) => self.pieces.pop_front(),
                Ok(false) => return,
                Err(_) => return self.is_gone = true,
            };
        }
    }

    /// False for what this connection has nothing to do with.
    fn take(&mut self, datagram: &Datagram) -> bool {
        let Ok(contents) = datagram.content.as_slice().try_into() else { return false };
        let (proto, source, destination) = (Protocol::Udp, datagram.from, self.own);
        let receive = Receive { proto, source, destination, contents };
        let input = Input::Receive(Instant::now(), receive);
        // What is broken is as if it had never come. What ends the connection, `send` notices.
        self.rtc.accepts(&input) && self.rtc.handle_input(input).is_ok()
    }

    /// Everything that is due now, and when to look again. None when it is over.
    async fn send(&mut self) -> Option<Instant> {
        while !self.is_gone && self.rtc.is_alive() {
            match self.rtc.poll_output().ok()? {
                Output::Timeout(next) => return Some(next),
                Output::Transmit(datagram) => {
                    let _ = self.socket.send_to(&datagram.contents, datagram.destination).await;
                }
                Output::Event(Event::ChannelOpen(..)) => self.is_through = true,
                Output::Event(Event::ChannelClose(_)) => return None,
                Output::Event(Event::ChannelData(heard)) => {
                    self.hearing.try_send(heard.data).ok()?;
                }
                Output::Event(_) => {}
            }
        }
        None
    }

    /// The last words may still be on their way, so it waits until they have arrived.
    async fn part(mut self) {
        let farewell = async {
            while self.rtc.channel(self.channel)?.buffered_amount() > 0 {
                let next = self.send().await?;
                self.wait(next).await?;
            }
            self.rtc.close().ok()?;
            while let Some(next) = self.send().await {
                self.wait(next).await?;
            }
            Some(())
        };
        let _ = timeout(shipped().greeting(), farewell).await;
    }

    async fn wait(&mut self, next: Instant) -> Option<()> {
        tokio::select! {
            datagram = self.arriving.recv() => {
                self.take(&datagram?);
            }
            () = sleep_until(next.into()) => {
                let _ = self.rtc.handle_input(Input::Timeout(Instant::now()));
            }
        }
        Some(())
    }
}
