//! What all the connections share: who is let in, and what there is to see.

use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Instant;

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use tokio::sync::watch;

use super::channel::{Identifier, Key};
use super::guests::{Guests, Listed, Pass, Standing};
use super::scene::Scene;
use super::words::Device;

/// As it stands in the address and in the browser of the phone.
pub fn written(bytes: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(bytes)
}

pub struct Phones {
    guests: Mutex<Guests>,
    scene: watch::Sender<Arc<Scene>>,
    /// Somebody came again or was removed, so each connection looks whether it still counts.
    changes: watch::Sender<()>,
}

impl Default for Phones {
    fn default() -> Self {
        Self {
            guests: Mutex::default(),
            scene: watch::channel(Arc::default()).0,
            changes: watch::channel(()).0,
        }
    }
}

impl Phones {
    fn guests(&self) -> MutexGuard<'_, Guests> {
        self.guests.lock().unwrap()
    }

    pub fn offer(&self) -> Result<Pass, String> {
        self.guests().offer(Instant::now())
    }

    pub fn withdraw(&self) {
        self.guests().withdraw();
    }

    pub fn find(&self, identifier: &Identifier) -> Option<(Key, Standing)> {
        self.guests().find(identifier, Instant::now())
    }

    pub fn admit(&self, identifier: &Identifier, device: Device) -> Option<(u32, Pass)> {
        self.guests().admit(identifier, device, Instant::now())
    }

    pub fn arrive(&self, number: u32) -> Option<u64> {
        let connection = self.guests().arrive(number);
        self.changes.send_replace(());
        connection
    }

    pub fn leave(&self, number: u32, connection: u64) {
        self.guests().leave(number, connection);
    }

    pub fn is_held(&self, number: u32, connection: u64) -> bool {
        self.guests().is_held(number, connection)
    }

    pub fn remove(&self, number: u32) {
        self.guests().remove(number);
        self.changes.send_replace(());
    }

    pub fn list(&self) -> Vec<Listed> {
        self.guests().list()
    }

    pub fn is_empty(&self) -> bool {
        self.guests().is_empty()
    }

    pub fn tell(&self, scene: Scene) {
        self.scene.send_replace(Arc::new(scene));
    }

    pub fn scene(&self) -> watch::Receiver<Arc<Scene>> {
        self.scene.subscribe()
    }

    pub fn changes(&self) -> watch::Receiver<()> {
        self.changes.subscribe()
    }
}
