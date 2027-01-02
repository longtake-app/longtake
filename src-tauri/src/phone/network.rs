//! Where this PC is in the network of the home, and who is a neighbour there.

use std::net::{IpAddr, Ipv4Addr};

pub use super::adapters::find;

const WHOLE: u32 = 32;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Place {
    pub address: Ipv4Addr,
    /// How many bits of it name the network.
    pub(super) network_bits: u8,
}

impl Place {
    /// Nobody beyond the router, even if it should let somebody through. This PC is its own one.
    pub fn is_neighbour(&self, other: IpAddr) -> bool {
        let moved = WHOLE.saturating_sub(u32::from(self.network_bits));
        let network = |address: Ipv4Addr| address.to_bits().checked_shr(moved).unwrap_or(0);
        match other {
            IpAddr::V4(other) => {
                let is_near = other.is_private() && network(other) == network(self.address);
                is_near || other == self.address
            }
            IpAddr::V6(_) => false,
        }
    }
}

#[cfg(test)]
impl Place {
    /// A test reaches nobody but its own PC.
    pub fn of_this_pc() -> Self {
        Self { address: Ipv4Addr::LOCALHOST, network_bits: 32 }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_same_network_is_near() {
        let place = Place { address: [192, 168, 0, 110].into(), network_bits: 24 };
        let is_near = |text: &str| place.is_neighbour(text.parse().unwrap());
        assert!(is_near("192.168.0.7") && is_near("192.168.0.110"));
        for far in ["192.168.1.7", "10.8.0.2", "8.8.8.8", "127.0.0.1", "::1"] {
            assert!(!is_near(far), "{far}");
        }
    }

    #[test]
    fn a_network_without_bits_is_still_a_private_one() {
        let place = Place { address: [10, 0, 0, 1].into(), network_bits: 0 };
        assert!(place.is_neighbour([10, 9, 9, 9].into()));
        assert!(!place.is_neighbour([8, 8, 8, 8].into()));
    }

    #[test]
    fn what_the_system_says_is_private() {
        // A PC without a network is no mistake.
        if let Ok(place) = find() {
            assert!(place.address.is_private());
        }
    }
}
