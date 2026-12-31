//! The door through which a television fetches the film. It opens for one address, to one
//! television, and closes with the end of the cast.

use std::fs::File;
use std::io::{BufRead, BufReader, Read, Seek, SeekFrom, Write};
use std::net::{IpAddr, Ipv4Addr, TcpListener, TcpStream, UdpSocket};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

use super::configuration::shipped;
use super::encoder::{Choices, Encoder};
use crate::engine::together;

const LONGEST_HEAD: u64 = 16 * 1024;
const PIECE: usize = 64 * 1024;
const PATIENCE: Duration = Duration::from_secs(30);

pub enum Supply {
    /// The file as it is, of this kind.
    Original(String),
    Converted(Encoder, Choices),
}

pub struct Offer {
    pub film: String,
    pub supply: Supply,
}

pub struct Server {
    pub address: String,
    is_open: Arc<AtomicBool>,
    own: (Ipv4Addr, u16),
}

impl Server {
    pub fn open(offer: Offer, television: Ipv4Addr) -> std::io::Result<Self> {
        let ours = way_to(television)?;
        let listener = TcpListener::bind((ours, 0))?;
        let own = (ours, listener.local_addr()?.port());
        // Nobody else in the home can guess the address.
        let path = format!("/{}", secret());
        let address = format!("http://{}:{}{path}", own.0, own.1);
        let is_open = Arc::new(AtomicBool::new(true));
        let (offer, open) = (Arc::new(offer), is_open.clone());
        std::thread::spawn(move || {
            for visitor in listener.incoming() {
                if !open.load(Ordering::Relaxed) {
                    return;
                }
                let Ok(visitor) = visitor else { continue };
                let is_expected = visitor.peer_addr().is_ok_and(|each| each.ip() == television);
                if is_expected {
                    let (offer, path) = (offer.clone(), path.clone());
                    std::thread::spawn(move || serve(visitor, &offer, &path));
                }
            }
        });
        Ok(Self { address, is_open, own })
    }
}

impl Drop for Server {
    fn drop(&mut self) {
        self.is_open.store(false, Ordering::Relaxed);
        // Wakes the listener, which then sees that it is over.
        let _ = TcpStream::connect(self.own);
    }
}

/// The address of this PC in the network of the television.
fn way_to(television: Ipv4Addr) -> std::io::Result<Ipv4Addr> {
    let socket = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0))?;
    // Nothing is sent: Windows only says which way it would take.
    socket.connect((television, 9))?;
    match socket.local_addr()?.ip() {
        IpAddr::V4(address) => Ok(address),
        IpAddr::V6(_) => Err(std::io::ErrorKind::Unsupported.into()),
    }
}

fn secret() -> String {
    // SAFETY: a plain call without arguments.
    let random = unsafe { windows::Win32::System::Com::CoCreateGuid() };
    random.map(|each| format!("{:032x}", each.to_u128())).unwrap_or_else(|_| "film".to_string())
}

#[derive(Debug, Default, PartialEq)]
struct Request {
    method: String,
    path: String,
    begins_at: f64,
    range: Option<(u64, Option<u64>)>,
}

fn read_request(visitor: &TcpStream) -> Option<Request> {
    let mut lines = BufReader::new(visitor.take(LONGEST_HEAD)).lines();
    let first = lines.next()?.ok()?;
    let mut words = first.split(' ');
    let method = words.next()?.to_string();
    let (path, more) = words.next().map(|each| each.split_once('?').unwrap_or((each, "")))?;
    let begins_at = more.strip_prefix("from=").and_then(|each| each.parse().ok()).unwrap_or(0.0);
    let mut request = Request { method, path: path.to_string(), begins_at, range: None };
    for line in lines.map_while(Result::ok).take_while(|line| !line.is_empty()) {
        if let Some((name, value)) = line.split_once(':') {
            if name.eq_ignore_ascii_case("range") {
                request.range = read_range(value.trim());
            }
        }
    }
    Some(request)
}

fn read_range(text: &str) -> Option<(u64, Option<u64>)> {
    let (first, last) = text.strip_prefix("bytes=")?.split_once('-')?;
    Some((first.parse().ok()?, last.parse().ok()))
}

/// A television that hangs up in the middle is no mistake: it does so whenever it is moved.
fn serve(mut visitor: TcpStream, offer: &Offer, path: &str) {
    let _ = visitor.set_read_timeout(Some(PATIENCE));
    let Some(request) = read_request(&visitor) else { return };
    let is_known = request.path == path && ["GET", "HEAD"].contains(&request.method.as_str());
    let _ = match (&offer.supply, is_known) {
        (_, false) => visitor.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n"),
        (Supply::Original(kind), _) => give_file(&mut visitor, &offer.film, kind, &request),
        (Supply::Converted(encoder, choices), _) => {
            give_converted(&mut visitor, &offer.film, encoder, choices, &request)
        }
    };
}

fn head(status: &str, kind: &str, more: &str) -> String {
    format!(
        "HTTP/1.1 {status}\r\nContent-Type: {kind}\r\nAccess-Control-Allow-Origin: *\r\n\
         Connection: close\r\n{more}\r\n"
    )
}

fn give_file(
    visitor: &mut TcpStream,
    film: &str,
    kind: &str,
    request: &Request,
) -> std::io::Result<()> {
    let mut file = File::open(film)?;
    let size = file.metadata()?.len();
    let (first, last) = request.range.unwrap_or((0, None));
    let last = last.unwrap_or(u64::MAX).min(size.saturating_sub(1));
    if first > last {
        let more = format!("Content-Range: bytes */{size}\r\nContent-Length: 0\r\n");
        return visitor.write_all(head("416 Range Not Satisfiable", kind, &more).as_bytes());
    }
    let length = last - first + 1;
    let mut more = format!("Accept-Ranges: bytes\r\nContent-Length: {length}\r\n");
    let status = if request.range.is_some() {
        more.push_str(&format!("Content-Range: bytes {first}-{last}/{size}\r\n"));
        "206 Partial Content"
    } else {
        "200 OK"
    };
    visitor.write_all(head(status, kind, &more).as_bytes())?;
    if request.method == "HEAD" {
        return Ok(());
    }
    file.seek(SeekFrom::Start(first))?;
    std::io::copy(&mut file.take(length), visitor).map(drop)
}

fn give_converted(
    visitor: &mut TcpStream,
    film: &str,
    encoder: &Encoder,
    choices: &Choices,
    request: &Request,
) -> std::io::Result<()> {
    visitor.write_all(head("200 OK", &shipped().converted.kind, "").as_bytes())?;
    if request.method == "HEAD" {
        return Ok(());
    }
    let mut engine = encoder.start(film, request.begins_at, choices)?;
    together::bind(&engine);
    let mut converted = engine.stdout.take().ok_or(std::io::ErrorKind::BrokenPipe)?;
    let mut piece = vec![0; PIECE];
    let given = loop {
        match converted.read(&mut piece) {
            Ok(0) => break Ok(()),
            Ok(count) => match visitor.write_all(&piece[..count]) {
                Ok(()) => {}
                Err(problem) => break Err(problem),
            },
            Err(problem) => break Err(problem),
        }
    };
    // Nobody listens any more, so it need not go on converting.
    let _ = engine.kill();
    let _ = engine.wait();
    given
}

#[cfg(test)]
#[path = "server_tests.rs"]
mod tests;
