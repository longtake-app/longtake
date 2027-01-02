//! Who may talk: the code that is on the screen now, and the phones that came in by one.

use std::time::Instant;

use serde::Serialize;

use super::channel::{random, Identifier, Key};
use super::configuration::shipped;
use super::words::Device;

/// A name and its secret. The name is said openly, the secret never.
#[derive(Clone)]
pub struct Pass {
    pub identifier: Identifier,
    pub key: Key,
}

impl Pass {
    fn new() -> Result<Self, String> {
        Ok(Self { identifier: random()?, key: random()? })
    }

    pub fn bytes(&self) -> Vec<u8> {
        [&self.identifier[..], &self.key].concat()
    }
}

struct Offer {
    pass: Pass,
    until: Instant,
}

struct Guest {
    number: u32,
    device: Device,
    pass: Pass,
    /// The connection that counts. A phone that comes again takes the place of its former one.
    connection: Option<u64>,
}

/// As the page of the program lists it.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Listed {
    number: u32,
    device: Device,
    is_here: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Standing {
    Offered,
    Known(u32),
}

#[derive(Default)]
pub struct Guests {
    offer: Option<Offer>,
    phones: Vec<Guest>,
    last_number: u32,
    last_connection: u64,
}

impl Guests {
    /// A new code. The one before is worth nothing from now on.
    pub fn offer(&mut self, now: Instant) -> Result<Pass, String> {
        self.offer = None;
        if self.is_full() {
            return Err("there is no room for another phone".into());
        }
        let pass = Pass::new()?;
        self.offer = Some(Offer { pass: pass.clone(), until: now + shipped().offer() });
        Ok(pass)
    }

    pub fn withdraw(&mut self) {
        self.offer = None;
    }

    pub fn is_full(&self) -> bool {
        self.phones.len() >= shipped().most_phones
    }

    pub fn is_empty(&self) -> bool {
        self.phones.is_empty()
    }

    pub fn find(&self, identifier: &Identifier, now: Instant) -> Option<(Key, Standing)> {
        if let Some(offer) = self.offer.as_ref().filter(|offer| now < offer.until) {
            if offer.pass.identifier == *identifier {
                return Some((offer.pass.key, Standing::Offered));
            }
        }
        let known = self.phones.iter().find(|each| each.pass.identifier == *identifier)?;
        Some((known.pass.key, Standing::Known(known.number)))
    }

    /// Lets a phone in that has proven the code. The code is used up, and the phone gets a pass of
    /// its own in its place.
    pub fn admit(
        &mut self,
        identifier: &Identifier,
        device: Device,
        now: Instant,
    ) -> Option<(u32, Pass)> {
        let (_, standing) = self.find(identifier, now)?;
        if standing != Standing::Offered || self.is_full() {
            return None;
        }
        self.offer = None;
        let pass = Pass::new().ok()?;
        self.last_number += 1;
        let number = self.last_number;
        self.phones.push(Guest { number, device, pass: pass.clone(), connection: None });
        Some((number, pass))
    }

    pub fn arrive(&mut self, number: u32) -> Option<u64> {
        self.last_connection += 1;
        let connection = self.last_connection;
        self.guest(number)?.connection = Some(connection);
        Some(connection)
    }

    pub fn leave(&mut self, number: u32, connection: u64) {
        if let Some(guest) = self.guest(number) {
            if guest.connection == Some(connection) {
                guest.connection = None;
            }
        }
    }

    pub fn is_held(&self, number: u32, connection: u64) -> bool {
        let guest = self.phones.iter().find(|each| each.number == number);
        guest.is_some_and(|each| each.connection == Some(connection))
    }

    pub fn remove(&mut self, number: u32) {
        self.phones.retain(|each| each.number != number);
    }

    pub fn list(&self) -> Vec<Listed> {
        let listed = |each: &Guest| Listed {
            number: each.number,
            device: each.device,
            is_here: each.connection.is_some(),
        };
        self.phones.iter().map(listed).collect()
    }

    fn guest(&mut self, number: u32) -> Option<&mut Guest> {
        self.phones.iter_mut().find(|each| each.number == number)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_code_lets_one_phone_in() {
        let (mut guests, now) = (Guests::default(), Instant::now());
        let code = guests.offer(now).unwrap();
        let (number, pass) = guests.admit(&code.identifier, Device::Iphone, now).unwrap();
        assert_ne!(pass.key, code.key, "the phone gets a pass of its own");
        assert_eq!(guests.find(&pass.identifier, now), Some((pass.key, Standing::Known(number))));
        assert!(guests.find(&code.identifier, now).is_none(), "the code is used up");
        assert!(guests.admit(&code.identifier, Device::Android, now).is_none());
        assert!(guests.admit(&pass.identifier, Device::Android, now).is_none());
    }

    #[test]
    fn a_code_ends_with_its_time_the_next_one_or_when_it_is_put_away() {
        let (mut guests, now) = (Guests::default(), Instant::now());
        let code = guests.offer(now).unwrap();
        assert!(guests.find(&code.identifier, now + shipped().offer()).is_none());
        let next = guests.offer(now).unwrap();
        assert!(guests.find(&code.identifier, now).is_none());
        guests.withdraw();
        assert!(guests.find(&next.identifier, now).is_none());
    }

    #[test]
    fn there_is_room_for_a_few() {
        let (mut guests, now) = (Guests::default(), Instant::now());
        for _ in 0..shipped().most_phones {
            let code = guests.offer(now).unwrap();
            guests.admit(&code.identifier, Device::Other, now).unwrap();
        }
        assert!(guests.offer(now).is_err());
        guests.remove(1);
        assert!(guests.offer(now).is_ok());
    }

    #[test]
    fn a_phone_that_comes_again_takes_its_own_place() {
        let (mut guests, now) = (Guests::default(), Instant::now());
        let code = guests.offer(now).unwrap();
        let (number, _) = guests.admit(&code.identifier, Device::Ipad, now).unwrap();
        let first = guests.arrive(number).unwrap();
        let second = guests.arrive(number).unwrap();
        assert!(!guests.is_held(number, first) && guests.is_held(number, second));
        guests.leave(number, first);
        assert!(guests.list()[0].is_here, "the former connection says nothing about the new one");
        guests.remove(number);
        assert!(!guests.is_held(number, second) && guests.arrive(number).is_none());
    }
}
