//! What is said between the program and one phone, encrypted and proven.
//!
//! Both know a key that only the code on the screen held. For each connection both add a random
//! number, and from all of it come two keys of its own, one for each direction. The words are
//! counted, and the count is part of the encryption: a word that was changed, left out, said twice
//! or taken from another connection cannot be opened, and the connection ends.

use chacha20poly1305::aead::{Aead, KeyInit};
use chacha20poly1305::{ChaCha20Poly1305, Key as CipherKey, Nonce};
use hkdf::Hkdf;
use sha2::Sha256;

pub const KEY: usize = 32;
pub const IDENTIFIER: usize = 16;
pub const SALT: usize = 32;
const COUNT: usize = 8;
const NONCE: usize = 12;
const PURPOSE: &[u8] = b"longtake phone";

pub type Key = [u8; KEY];
pub type Identifier = [u8; IDENTIFIER];
pub type Salt = [u8; SALT];

/// From the random numbers of Windows. Without them there is no door.
pub fn random<const LENGTH: usize>() -> Result<[u8; LENGTH], String> {
    let mut bytes = [0; LENGTH];
    getrandom::fill(&mut bytes).map_err(|problem| problem.to_string())?;
    Ok(bytes)
}

/// The first thing a phone says, and the only one that is not encrypted.
pub struct Greeting {
    pub identifier: Identifier,
    pub salt: Salt,
}

impl Greeting {
    pub fn read(bytes: &[u8], version: u8) -> Option<Self> {
        let (first, rest) = bytes.split_first()?;
        let (identifier, salt) = rest.split_at_checked(IDENTIFIER)?;
        let is_ours = *first == version && salt.len() == SALT;
        is_ours.then_some(Self {
            identifier: identifier.try_into().ok()?,
            salt: salt.try_into().ok()?,
        })
    }
}

struct Direction {
    cipher: ChaCha20Poly1305,
    count: u64,
}

impl Direction {
    fn new(key: &[u8]) -> Option<Self> {
        let key = CipherKey::try_from(key).ok()?;
        Some(Self { cipher: ChaCha20Poly1305::new(&key), count: 0 })
    }

    /// Never the same number twice under one key.
    fn next(&mut self) -> Option<Nonce> {
        let mut nonce = [0; NONCE];
        nonce[NONCE - COUNT..].copy_from_slice(&self.count.to_le_bytes());
        self.count = self.count.checked_add(1)?;
        Some(Nonce::from(nonce))
    }
}

pub struct Channel {
    hearing: Direction,
    saying: Direction,
}

impl Channel {
    pub fn new(key: &Key, greeting: &Greeting, ours: &Salt) -> Option<Self> {
        let salt = [greeting.salt, *ours].concat();
        let purpose = [PURPOSE, &greeting.identifier].concat();
        let mut keys = [0; 2 * KEY];
        Hkdf::<Sha256>::new(Some(&salt), key).expand(&purpose, &mut keys).ok()?;
        let (theirs, own) = keys.split_at(KEY);
        Some(Self { hearing: Direction::new(theirs)?, saying: Direction::new(own)? })
    }

    pub fn seal(&mut self, words: &[u8]) -> Option<Vec<u8>> {
        let nonce = self.saying.next()?;
        self.saying.cipher.encrypt(&nonce, words).ok()
    }

    /// None when it does not come from the other side, or not as the next word.
    pub fn open(&mut self, sealed: &[u8]) -> Option<Vec<u8>> {
        let nonce = self.hearing.next()?;
        self.hearing.cipher.decrypt(&nonce, sealed).ok()
    }

    /// The same connection as the phone sees it.
    #[cfg(test)]
    pub fn turned(self) -> Self {
        Self { hearing: self.saying, saying: self.hearing }
    }
}

#[cfg(test)]
#[path = "channel_tests.rs"]
mod tests;
