//! Asks the home network which televisions take Google Cast.
//!
//! One question to everybody (multicast DNS), answered to a door of our own, so that Windows needs
//! no opening for it and nothing listens afterwards.

use std::collections::BTreeMap;
use std::net::{Ipv4Addr, SocketAddrV4, UdpSocket};
use std::time::{Duration, Instant};

use serde::Serialize;

use super::configuration::shipped;

const EVERYBODY: SocketAddrV4 = SocketAddrV4::new(Ipv4Addr::new(224, 0, 0, 251), 5353);
const PAUSE: Duration = Duration::from_millis(400);
const HEADER_BYTES: usize = 12;
const POINTER: u16 = 12;
const TEXT: u16 = 16;
const PLACE: u16 = 33;
/// "Answer me and nobody else", and the internet class.
const ANSWER_ME: u16 = 0x8001;

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Television {
    pub identifier: String,
    pub name: String,
    pub model: String,
    pub address: Ipv4Addr,
    pub port: u16,
}

pub fn find() -> Result<Vec<Television>, String> {
    let configuration = shipped();
    let socket = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).map_err(|each| each.to_string())?;
    socket.set_read_timeout(Some(PAUSE)).map_err(|problem| problem.to_string())?;
    let question = question(&configuration.service);
    let mut found = BTreeMap::new();
    let end = Instant::now() + configuration.search();
    let mut packet = [0; 9000];
    while Instant::now() < end {
        socket.send_to(&question, EVERYBODY).map_err(|problem| problem.to_string())?;
        while let Ok((length, from)) = socket.recv_from(&mut packet) {
            let std::net::IpAddr::V4(address) = from.ip() else { continue };
            if let Some(television) = read(&packet[..length], address) {
                found.insert(television.identifier.clone(), television);
            }
        }
    }
    Ok(found.into_values().collect())
}

fn question(service: &str) -> Vec<u8> {
    let mut packet = vec![0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0];
    for part in service.split('.') {
        packet.push(part.len() as u8);
        packet.extend(part.as_bytes());
    }
    packet.push(0);
    packet.extend(POINTER.to_be_bytes());
    packet.extend(ANSWER_ME.to_be_bytes());
    packet
}

/// A television tells its name ("fn"), its model ("md") and a number that stays its own ("id").
fn read(packet: &[u8], address: Ipv4Addr) -> Option<Television> {
    let count =
        |place: usize| Some(u16::from_be_bytes([*packet.get(place)?, *packet.get(place + 1)?]));
    let questions = count(4)?;
    let records = count(6)? + count(8)? + count(10)?;
    let mut place = HEADER_BYTES;
    for _ in 0..questions {
        place = after_name(packet, place)? + 4;
    }
    let (mut texts, mut port) = (BTreeMap::new(), None);
    for _ in 0..records {
        place = after_name(packet, place)?;
        let kind = count(place)?;
        let length = count(place + 8)? as usize;
        let content = packet.get(place + 10..place + 10 + length)?;
        match kind {
            TEXT => texts.extend(read_texts(content)),
            PLACE => port = Some(u16::from_be_bytes([*content.get(4)?, *content.get(5)?])),
            _ => {}
        }
        place += 10 + length;
    }
    Some(Television {
        identifier: texts.remove("id")?,
        name: texts.remove("fn")?,
        model: texts.remove("md").unwrap_or_default(),
        address,
        port: port?,
    })
}

fn after_name(packet: &[u8], mut place: usize) -> Option<usize> {
    loop {
        match *packet.get(place)? {
            0 => return Some(place + 1),
            // The rest of the name stands elsewhere.
            length if length & 0xc0 == 0xc0 => return Some(place + 2),
            length => place += 1 + usize::from(length),
        }
    }
}

fn read_texts(mut content: &[u8]) -> BTreeMap<String, String> {
    let mut texts = BTreeMap::new();
    while let Some((length, rest)) = content.split_first() {
        let Some((text, rest)) = rest.split_at_checked(usize::from(*length)) else { break };
        if let Some((name, value)) = String::from_utf8_lossy(text).split_once('=') {
            texts.insert(name.to_string(), value.to_string());
        }
        content = rest;
    }
    texts
}

#[cfg(test)]
mod tests {
    use super::*;

    fn record(kind: u16, content: &[u8]) -> Vec<u8> {
        // Its name is that of the question.
        let mut record = vec![0xc0, HEADER_BYTES as u8];
        record.extend(kind.to_be_bytes());
        record.extend([0, 1, 0, 0, 0, 120]);
        record.extend((content.len() as u16).to_be_bytes());
        record.extend(content);
        record
    }

    fn answer() -> Vec<u8> {
        let mut packet = question("_googlecast._tcp.local");
        packet[7] = 1;
        packet[11] = 1;
        let texts = ["id=abc", "fn=\u{0e2b}\u{0e49}\u{0e2d}\u{0e07}", "md=Projector"];
        let texts = texts.iter().flat_map(|text| [&[text.len() as u8], text.as_bytes()].concat());
        packet.extend(record(TEXT, &texts.collect::<Vec<_>>()));
        packet.extend(record(PLACE, &[0, 0, 0, 0, 0x1f, 0x49, 0]));
        packet
    }

    #[test]
    fn a_television_is_read_from_its_answer() {
        let address = Ipv4Addr::new(192, 168, 1, 20);
        let television = read(&answer(), address).unwrap();
        assert_eq!(television.name, "\u{0e2b}\u{0e49}\u{0e2d}\u{0e07}");
        assert_eq!((television.port, television.address), (8009, address));
    }

    #[test]
    fn an_answer_that_is_cut_short_is_none() {
        let whole = answer();
        for length in 0..whole.len() {
            assert_eq!(read(&whole[..length], Ipv4Addr::LOCALHOST), None, "{length}");
        }
    }
}
