//! Listens for phones, for as long as somebody wants it to.

use std::net::IpAddr;
use std::sync::Arc;

use futures_util::future::BoxFuture;
use tokio::io::AsyncWriteExt;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{watch, Semaphore};
use tokio::time::timeout;
use tokio_tungstenite::tungstenite::handshake::derive_accept_key;

use super::configuration::shipped;
use super::conversation;
use super::network::Place as Home;
use super::pages::{self, Head, TALK};
use super::phones::Phones;
use super::words::{Order, Place};

/// What the door needs from the program behind it.
pub trait House: Send + Sync + 'static {
    fn file(&self, name: &str) -> Option<Vec<u8>>;
    fn order(&self, order: Order);
    fn picture(&self, place: Place) -> BoxFuture<'static, Option<Vec<u8>>>;
    /// The list of phones is another one now.
    fn phones_changed(&self);
}

pub struct Door {
    /// As the browser of a phone names it: the address and the port.
    pub address: String,
    /// Gone with the door, and everybody who came through it hears that.
    _is_open: watch::Sender<()>,
}

/// Each visitor gets its own.
#[derive(Clone)]
pub struct Visit {
    pub house: Arc<dyn House>,
    pub phones: Arc<Phones>,
    pub is_open: watch::Receiver<()>,
    own: String,
}

impl Door {
    pub async fn open(
        home: Home,
        house: Arc<dyn House>,
        phones: Arc<Phones>,
    ) -> std::io::Result<Self> {
        // Only on the address of the home network, and Windows chooses a port that is free.
        let listener = TcpListener::bind((home.address, 0)).await?;
        let address = listener.local_addr()?.to_string();
        let (sender, is_open) = watch::channel(());
        let visit = Visit { house, phones, is_open, own: address.clone() };
        tokio::spawn(listen(listener, home, visit));
        Ok(Self { address, _is_open: sender })
    }
}

async fn listen(listener: TcpListener, home: Home, visit: Visit) {
    let room = Arc::new(Semaphore::new(shipped().most_visitors));
    let mut is_open = visit.is_open.clone();
    loop {
        let (visitor, from) = tokio::select! {
            _ = is_open.changed() => return,
            visitor = listener.accept() => match visitor {
                Ok(visitor) => visitor,
                Err(_) => continue,
            },
        };
        if !is_welcome(&home, from.ip()) {
            continue;
        }
        let Ok(place) = room.clone().try_acquire_owned() else { continue };
        let visit = visit.clone();
        tokio::spawn(async move {
            receive(visitor, visit).await;
            drop(place);
        });
    }
}

fn is_welcome(home: &Home, from: IpAddr) -> bool {
    home.is_neighbour(from)
}

async fn receive(mut visitor: TcpStream, visit: Visit) {
    let head = timeout(shipped().greeting(), pages::read_head(&mut visitor)).await;
    let Ok(Some(head)) = head else { return };
    // A website that gives its own name this address, to reach through a browser into the home,
    // is known by the name.
    if head.value("host") != visit.own {
        return;
    }
    if head.path == TALK {
        if let Some(answer) = accept(&head, &visit.own) {
            if visitor.write_all(answer.as_bytes()).await.is_ok() {
                conversation::hold(visitor, visit).await;
            }
        }
        return;
    }
    let _ = timeout(shipped().greeting(), give(&mut visitor, &head.path, &visit)).await;
}

/// The page of another place may not talk here, even in a browser of this home.
fn accept(head: &Head, own: &str) -> Option<String> {
    let key = head.value("sec-websocket-key");
    let is_ours = head.value("origin") == format!("http://{own}");
    let is_socket = head.value("upgrade").eq_ignore_ascii_case("websocket")
        && head.value("sec-websocket-version") == "13";
    (is_ours && is_socket && !key.is_empty()).then(|| {
        let accepted = derive_accept_key(key.as_bytes());
        format!(
            "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\
             Sec-WebSocket-Accept: {accepted}\r\n\r\n"
        )
    })
}

async fn give(visitor: &mut TcpStream, path: &str, visit: &Visit) -> std::io::Result<()> {
    let file = pages::file_of(path)
        .and_then(|(name, kind)| visit.house.file(&name).map(|content| (content, kind)));
    let (status, content, kind) = match file {
        Some((content, kind)) => ("200 OK", content, kind),
        None => ("404 Not Found", Vec::new(), "text/plain"),
    };
    let head = pages::head_of(status, kind, content.len(), &visit.own);
    visitor.write_all(head.as_bytes()).await?;
    visitor.write_all(&content).await?;
    visitor.shutdown().await
}

#[cfg(test)]
#[path = "door_tests.rs"]
mod tests;
