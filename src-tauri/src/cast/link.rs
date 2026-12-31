//! The line to a television, over which messages go both ways.

use std::io::{ErrorKind, Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::time::Duration;

use native_tls::TlsConnector;
use serde_json::Value;

use super::messages::Message;

const CONNECT_TIME: Duration = Duration::from_secs(5);
const OURS: &str = "sender-longtake";

pub trait Line: Read + Write + Send {}
impl<Any: Read + Write + Send> Line for Any {}

pub struct Link {
    line: Box<dyn Line>,
    arrived: Vec<u8>,
}

impl Link {
    /// `listen` is how long `hear` waits before it gives back nothing.
    pub fn open(television: SocketAddr, listen: Duration) -> Result<Self, String> {
        let line = TcpStream::connect_timeout(&television, CONNECT_TIME)
            .and_then(|line| line.set_read_timeout(Some(CONNECT_TIME)).map(|()| line))
            .map_err(|problem| problem.to_string())?;
        // Every television signs for itself, so there is nobody whose word could be asked. What is
        // said here is no secret: which film, and where it stands.
        let secure = TlsConnector::builder()
            .danger_accept_invalid_certs(true)
            .danger_accept_invalid_hostnames(true)
            .use_sni(false)
            .build()
            .map_err(|problem| problem.to_string())?;
        let line = secure
            .connect(&television.ip().to_string(), line)
            .map_err(|problem| problem.to_string())?;
        let waits = line.get_ref().set_read_timeout(Some(listen));
        waits.map_err(|problem| problem.to_string())?;
        Ok(Self::over(line))
    }

    pub fn over(line: impl Line + 'static) -> Self {
        Self { line: Box::new(line), arrived: Vec::new() }
    }

    pub fn say(&mut self, destination: &str, subject: &str, content: &Value) -> Result<(), String> {
        let message = Message {
            source: OURS.to_string(),
            destination: destination.to_string(),
            subject: subject.to_string(),
            content: content.to_string(),
        };
        let written = self.line.write_all(&message.write()).and_then(|()| self.line.flush());
        written.map_err(|problem| problem.to_string())
    }

    /// None when nobody said anything for a moment.
    pub fn hear(&mut self) -> Result<Option<Message>, String> {
        if let Some(message) = Message::take(&mut self.arrived)? {
            return Ok(Some(message));
        }
        let mut some = [0; 8192];
        match self.line.read(&mut some) {
            Ok(0) => Err("the television ended the connection".to_string()),
            Ok(count) => {
                self.arrived.extend(&some[..count]);
                Message::take(&mut self.arrived)
            }
            Err(problem) if is_silence(problem.kind()) => Ok(None),
            Err(problem) => Err(problem.to_string()),
        }
    }
}

fn is_silence(kind: ErrorKind) -> bool {
    matches!(kind, ErrorKind::WouldBlock | ErrorKind::TimedOut | ErrorKind::Interrupted)
}
