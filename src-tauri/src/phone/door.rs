//! Listens for phones, for as long as somebody wants it to, and answers only to those who know the
//! secret of the code. To everybody else in the network there is nothing here.

use std::collections::{HashMap, VecDeque};
use std::future::Future;
use std::net::{SocketAddr, SocketAddrV4};
use std::pin::Pin;
use std::sync::Arc;
use std::time::{Duration, Instant};

use str0m::ice::StunMessage;
use str0m::net::{Protocol, Receive};
use str0m::{Input, Rtc};
use tokio::net::UdpSocket;
use tokio::sync::{mpsc, watch};
use tokio::time::{sleep, timeout};

use super::configuration::shipped;
use super::conversation;
use super::network::Place as Home;
use super::phones::Phones;
use super::tunnel::Tunnel;
use super::visitor::{Datagram, Visitor};
use super::words::{Order, Place};

/// No datagram of a browser is larger.
const LARGEST: usize = 2048;
/// Of one phone: its networks, and those it had before it moved.
const MOST_ADDRESSES: usize = 8;
/// After the network has reported a problem, so that one that stays does not keep the PC busy.
const PAUSE: Duration = Duration::from_millis(50);

/// A picture that is on its way.
pub type Making = Pin<Box<dyn Future<Output = Option<Vec<u8>>> + Send>>;

/// What the door needs from the program behind it.
pub trait House: Send + Sync + 'static {
    fn order(&self, order: Order);
    fn picture(&self, place: Place) -> Making;
    /// The list of phones is another one now.
    fn phones_changed(&self);
}

pub struct Door {
    /// What a code says of this door.
    pub bytes: Vec<u8>,
    /// Gone with the door, and everybody who came through it hears that.
    _is_open: watch::Sender<()>,
}

/// Each visitor gets its own.
#[derive(Clone)]
pub struct Visit {
    pub house: Arc<dyn House>,
    pub phones: Arc<Phones>,
    pub is_open: watch::Receiver<()>,
}

impl Door {
    pub async fn open(
        home: Home,
        house: Arc<dyn House>,
        phones: Arc<Phones>,
    ) -> Result<Self, String> {
        // Only on the address of the home network, and Windows chooses a port that is free.
        let socket = UdpSocket::bind((home.address, 0)).await;
        let socket = socket.map_err(|problem| problem.to_string())?;
        let port = socket.local_addr().map_err(|problem| problem.to_string())?.port();
        let own = SocketAddrV4::new(home.address, port);
        let tunnel = Tunnel::new(own)?;
        let bytes = tunnel.bytes();
        let (sender, is_open) = watch::channel(());
        let visit = Visit { house, phones, is_open };
        let hall = Hall {
            gate: tunnel.gate(),
            tunnel,
            own: own.into(),
            socket: Arc::new(socket),
            visit,
            guests: HashMap::new(),
            gone: VecDeque::new(),
            is_closing: false,
        };
        tokio::spawn(hall.listen(home));
        Ok(Self { bytes, _is_open: sender })
    }
}

struct Guest {
    post: mpsc::Sender<Datagram>,
    /// A phone with two networks knocks from both.
    addresses: Vec<SocketAddr>,
}

/// Everybody who came through the door, by the name that a browser gives one connection.
struct Hall {
    gate: Rtc,
    tunnel: Tunnel,
    own: SocketAddr,
    socket: Arc<UdpSocket>,
    visit: Visit,
    guests: HashMap<String, Guest>,
    /// A browser that slept goes on with a connection that has ended here. It must not be
    /// answered, or it would believe that somebody still listens.
    gone: VecDeque<String>,
    is_closing: bool,
}

impl Hall {
    async fn listen(mut self, home: Home) {
        let mut is_open = self.visit.is_open.clone();
        loop {
            tokio::select! {
                _ = is_open.changed() => break,
                () = self.hear(&home) => {}
            }
        }
        // Everybody is told, and may still answer. Nobody else comes in.
        self.is_closing = true;
        let farewell = async {
            while !self.guests.is_empty() {
                let _ = timeout(PAUSE, self.hear(&home)).await;
                self.sweep();
            }
        };
        let _ = timeout(shipped().greeting(), farewell).await;
    }

    async fn hear(&mut self, home: &Home) {
        let mut room = [0; LARGEST];
        match self.socket.recv_from(&mut room).await {
            Ok((length, from)) if home.is_neighbour(from.ip()) => {
                self.receive(Datagram { from, content: room[..length].to_vec() });
            }
            Ok(_) => {}
            Err(_) => sleep(PAUSE).await,
        }
    }

    fn receive(&mut self, datagram: Datagram) {
        self.sweep();
        let Some(name) = self.name_of(&datagram) else { return };
        if !self.guests.contains_key(&name) && self.let_in(&name).is_none() {
            return;
        }
        let Some(guest) = self.guests.get_mut(&name) else { return };
        if !guest.addresses.contains(&datagram.from) {
            guest.addresses.truncate(MOST_ADDRESSES - 1);
            guest.addresses.insert(0, datagram.from);
        }
        // When too much waits, the phone says it again.
        let _ = guest.post.try_send(datagram);
    }

    /// Whoever knows the secret says a name along with it. Anything else is only heard from where
    /// such a one came.
    fn name_of(&self, datagram: &Datagram) -> Option<String> {
        if let Ok(message) = StunMessage::parse(&datagram.content) {
            let contents = datagram.content.as_slice().try_into().ok()?;
            let (proto, source, destination) = (Protocol::Udp, datagram.from, self.own);
            let receive = Receive { proto, source, destination, contents };
            let knows = self.gate.accepts(&Input::Receive(Instant::now(), receive));
            let (_, name) = message.split_username().filter(|_| knows)?;
            return Some(name.into());
        }
        let is_from = |(_, guest): &(&String, &Guest)| guest.addresses.contains(&datagram.from);
        self.guests.iter().find(is_from).map(|(name, _)| name.clone())
    }

    fn sweep(&mut self) {
        let ended = self.guests.extract_if(|_, guest| guest.post.is_closed());
        self.gone.extend(ended.map(|(name, _)| name));
        let surplus = self.gone.len().saturating_sub(shipped().most_visitors);
        self.gone.drain(..surplus);
    }

    fn let_in(&mut self, name: &str) -> Option<()> {
        let is_gone = self.gone.iter().any(|each| each == name);
        if self.is_closing || is_gone || self.guests.len() >= shipped().most_visitors {
            return None;
        }
        let connection = self.tunnel.connection(name)?;
        let (visitor, line, post) = Visitor::new(connection, self.socket.clone(), self.own);
        self.guests.insert(name.into(), Guest { post, addresses: Vec::new() });
        tokio::spawn(visitor.carry());
        tokio::spawn(conversation::hold(line, self.visit.clone()));
        Some(())
    }
}

#[cfg(test)]
#[path = "door_tests.rs"]
mod tests;
