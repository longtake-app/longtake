//! A phone for the tests, which goes the whole way through the network as a browser does.

use std::net::{Ipv4Addr, SocketAddr};
use std::sync::Arc;
use std::time::{Duration, Instant};

use str0m::channel::{ChannelConfig, ChannelId};
use str0m::crypto::{from_feature_flags, Fingerprint};
use str0m::ice::IceCreds;
use str0m::net::{Protocol, Receive};
use str0m::{Candidate, Event, Input, Output, Rtc};
use tokio::net::UdpSocket;
use tokio::time::timeout_at;

use super::channel::{Channel, Greeting, IDENTIFIER, KEY, SALT};
use super::configuration::shipped;

/// Longer than anything here takes, and short enough for a test that waits for nothing.
const PATIENCE: Duration = Duration::from_secs(3);
const SALT_OF_TRIALS: [u8; SALT] = [5; SALT];

pub struct Phone {
    rtc: Rtc,
    line: ChannelId,
    socket: UdpSocket,
    own: SocketAddr,
    pub channel: Option<Channel>,
    /// It was told that only a new code lets it in again.
    pub is_over: bool,
}

impl Phone {
    /// As far as the tunnel goes. None when nobody answers, or not the one of the code.
    pub async fn knock(door: &[u8]) -> Option<Self> {
        let mut phone = Self::before(door).await;
        loop {
            if let Event::ChannelOpen(..) = phone.next().await? {
                return Some(phone);
            }
        }
    }

    /// The first thing that a browser sends.
    pub async fn first_words(door: &[u8]) -> Vec<u8> {
        let mut phone = Self::before(door).await;
        loop {
            match phone.rtc.poll_output().unwrap() {
                Output::Transmit(datagram) => return datagram.contents.to_vec(),
                Output::Timeout(next) => {
                    phone.rtc.handle_input(Input::Timeout(next)).unwrap();
                }
                Output::Event(_) => {}
            }
        }
    }

    async fn before(door: &[u8]) -> Self {
        let (address, rest) = door.split_at(size_of::<Ipv4Addr>());
        let (port, rest) = rest.split_at(2);
        let (secret, fingerprint) = rest.split_at(16);
        let address = Ipv4Addr::from(<[u8; 4]>::try_from(address).unwrap());
        let door = SocketAddr::from((address, u16::from_be_bytes(port.try_into().unwrap())));
        let socket = UdpSocket::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
        let own = socket.local_addr().unwrap();
        let provider = Arc::new(from_feature_flags());
        let mut rtc = Rtc::builder().set_crypto_provider(provider).build(Instant::now());
        rtc.add_local_candidate(Candidate::host(own, Protocol::Udp).unwrap());
        rtc.add_remote_candidate(Candidate::host(door, Protocol::Udp).unwrap());
        let mut wishes = rtc.direct_api();
        let pass = secret.iter().map(|byte| format!("{byte:02x}")).collect();
        wishes.set_remote_ice_credentials(IceCreds { ufrag: "longtake".into(), pass });
        let bytes = fingerprint.to_vec();
        wishes.set_remote_fingerprint(Fingerprint { hash_func: "sha-256".into(), bytes });
        wishes.set_ice_controlling(true);
        wishes.start_dtls(true).unwrap();
        wishes.start_sctp(true);
        let line = ChannelConfig { negotiated: Some(0), ..ChannelConfig::default() };
        let line = wishes.create_data_channel(line);
        Self { rtc, line, socket, own, channel: None, is_over: false }
    }

    pub async fn greet(door: &[u8], pass: &[u8]) -> Self {
        let mut phone = Self::knock(door).await.unwrap();
        let (identifier, key) = pass.split_at(IDENTIFIER);
        let salt = SALT_OF_TRIALS;
        phone.say_openly(&[&[shipped().version][..], identifier, &salt].concat());
        if let Some(answer) = phone.hear_sealed().await {
            let (ours, proof) = answer.split_at(SALT);
            let greeting = Greeting { identifier: identifier.try_into().unwrap(), salt };
            let key: [u8; KEY] = key.try_into().unwrap();
            let channel = Channel::new(&key, &greeting, ours.try_into().unwrap());
            let mut channel = channel.unwrap().turned();
            phone.channel = channel.open(proof).map(|_| channel);
        }
        phone
    }

    pub fn say_openly(&mut self, words: &[u8]) {
        assert!(self.rtc.channel(self.line).unwrap().write(true, words).unwrap());
    }

    pub fn say(&mut self, words: &str) {
        let sealed = self.channel.as_mut().unwrap().seal(words.as_bytes()).unwrap();
        self.say_openly(&sealed);
    }

    pub async fn hear(&mut self) -> Option<Vec<u8>> {
        let sealed = self.hear_sealed().await?;
        self.channel.as_mut()?.open(&sealed)
    }

    /// Its own pass and the first scene.
    pub async fn hear_welcome(&mut self) {
        for _ in 0..2 {
            self.hear().await.unwrap();
        }
    }

    async fn hear_sealed(&mut self) -> Option<Vec<u8>> {
        let mut words = Vec::new();
        loop {
            let Event::ChannelData(heard) = self.next().await? else { continue };
            let (mark, piece) = heard.data.split_first()?;
            words.extend_from_slice(piece);
            match mark {
                0 => {}
                1 => return Some(words),
                _ => {
                    self.is_over = true;
                    return None;
                }
            }
        }
    }

    /// None when the connection is over, or nothing happens.
    async fn next(&mut self) -> Option<Event> {
        let limit = Instant::now() + PATIENCE;
        let mut room = [0; 2048];
        while self.rtc.is_alive() && Instant::now() < limit {
            let next = match self.rtc.poll_output().ok()? {
                Output::Event(Event::ChannelClose(_)) => return None,
                Output::Event(event) => return Some(event),
                Output::Transmit(datagram) => {
                    let _ = self.socket.send_to(&datagram.contents, datagram.destination).await;
                    continue;
                }
                Output::Timeout(next) => next.min(limit),
            };
            let arrived = timeout_at(next.into(), self.socket.recv_from(&mut room)).await;
            let now = Instant::now();
            let Ok(Ok((length, source))) = arrived else {
                self.rtc.handle_input(Input::Timeout(now)).ok()?;
                continue;
            };
            let contents = room[..length].try_into().unwrap();
            let (proto, destination) = (Protocol::Udp, self.own);
            let receive = Receive { proto, source, destination, contents };
            self.rtc.handle_input(Input::Receive(now, receive)).ok()?;
        }
        None
    }
}
