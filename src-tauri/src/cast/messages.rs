//! One message of Google Cast: a protocol buffer with seven fields, its length in front.

/// More than this no television sends, so it is not a message.
const LARGEST_BYTES: usize = 64 * 1024;
const LENGTH_BYTES: usize = 4;
const VERSION: u8 = 1;
const SOURCE: u8 = 2;
const DESTINATION: u8 = 3;
const SUBJECT: u8 = 4;
const CONTENT_KIND: u8 = 5;
const CONTENT: u8 = 6;
/// How a field is written: a number, or bytes with their length in front.
const NUMBER: u8 = 0;
const BYTES: u8 = 2;

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Message {
    pub source: String,
    pub destination: String,
    pub subject: String,
    pub content: String,
}

impl Message {
    pub fn write(&self) -> Vec<u8> {
        let mut body = vec![VERSION << 3 | NUMBER, 0];
        let texts =
            [(SOURCE, &self.source), (DESTINATION, &self.destination), (SUBJECT, &self.subject)];
        for (field, text) in texts {
            write_text(&mut body, field, text);
        }
        body.extend([CONTENT_KIND << 3 | NUMBER, 0]);
        write_text(&mut body, CONTENT, &self.content);
        let mut whole = (body.len() as u32).to_be_bytes().to_vec();
        whole.extend(body);
        whole
    }

    /// Takes the first whole message out of what has arrived. None while more has to come.
    pub fn take(arrived: &mut Vec<u8>) -> Result<Option<Self>, String> {
        let Some(length) = arrived.first_chunk::<LENGTH_BYTES>() else { return Ok(None) };
        let length = u32::from_be_bytes(*length) as usize;
        if length > LARGEST_BYTES {
            return Err("that is not a message".to_string());
        }
        if arrived.len() < LENGTH_BYTES + length {
            return Ok(None);
        }
        let body: Vec<u8> = arrived.drain(..LENGTH_BYTES + length).skip(LENGTH_BYTES).collect();
        Self::read(&body).map(Some).ok_or_else(|| "a message was cut short".to_string())
    }

    fn read(mut body: &[u8]) -> Option<Self> {
        let mut message = Self::default();
        while !body.is_empty() {
            let key = read_number(&mut body)?;
            let number = read_number(&mut body)?;
            if key as u8 & 0b111 != BYTES {
                continue;
            }
            let (text, rest) = body.split_at_checked(number as usize)?;
            body = rest;
            let text = String::from_utf8_lossy(text).into_owned();
            match (key >> 3) as u8 {
                SOURCE => message.source = text,
                DESTINATION => message.destination = text,
                SUBJECT => message.subject = text,
                CONTENT => message.content = text,
                _ => {}
            }
        }
        Some(message)
    }
}

fn write_text(body: &mut Vec<u8>, field: u8, text: &str) {
    body.push(field << 3 | BYTES);
    let mut length = text.len();
    while length > 0x7f {
        body.push(length as u8 | 0x80);
        length >>= 7;
    }
    body.push(length as u8);
    body.extend(text.as_bytes());
}

fn read_number(body: &mut &[u8]) -> Option<u64> {
    let mut number = 0;
    for place in 0..10 {
        let (byte, rest) = body.split_first()?;
        *body = rest;
        number |= u64::from(byte & 0x7f) << (7 * place);
        if byte & 0x80 == 0 {
            return Some(number);
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(content: &str) -> Message {
        Message {
            source: "sender-0".into(),
            destination: "receiver-0".into(),
            subject: "urn:x-cast:com.google.cast.tp.heartbeat".into(),
            content: content.into(),
        }
    }

    #[test]
    fn what_is_written_is_read_again_however_it_arrives() {
        let (short, long) = (sample("{\"type\":\"PING\"}"), sample(&"x".repeat(5000)));
        let mut arrived = Vec::new();
        let mut read = Vec::new();
        for byte in [short.write(), long.write()].concat() {
            arrived.push(byte);
            read.extend(Message::take(&mut arrived).unwrap());
        }
        assert_eq!(read, [short, long]);
        assert!(arrived.is_empty());
    }

    #[test]
    fn nonsense_ends_the_talk_and_not_the_program() {
        assert!(Message::take(&mut vec![0xff; 40]).is_err());
        assert!(Message::take(&mut vec![0, 0, 0, 3, 0x12, 0x7f, 0x41]).is_err());
        assert_eq!(Message::take(&mut vec![0, 0]), Ok(None));
    }
}
