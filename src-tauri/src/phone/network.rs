//! Where this PC is in the network of the home, and who is a neighbour there.

use std::net::{IpAddr, Ipv4Addr};

use windows::Win32::NetworkManagement::IpHelper::{
    GetAdaptersAddresses, GAA_FLAG_INCLUDE_GATEWAYS, IP_ADAPTER_ADDRESSES_LH,
};
use windows::Win32::NetworkManagement::Ndis::IfOperStatusUp;
use windows::Win32::Networking::WinSock::{AF_INET, SOCKADDR_IN};

/// Windows asks for room for about 15 kB and says when it needs more.
const ROOM: u32 = 32 * 1024;
const TRIES: usize = 4;
const WHOLE: u32 = 32;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Place {
    pub address: Ipv4Addr,
    /// How many bits of it name the network.
    network_bits: u8,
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

/// The adapter that has a router behind it. Those of virtual machines and of most tunnels have
/// none, and an address that is open to the whole internet is never taken.
pub fn find() -> Result<Place, String> {
    let mut size = ROOM;
    for _ in 0..TRIES {
        let mut room = vec![0u64; (size as usize).div_ceil(size_of::<u64>())];
        let first = room.as_mut_ptr().cast::<IP_ADAPTER_ADDRESSES_LH>();
        let family = u32::from(AF_INET.0);
        // SAFETY: the room is as large as is said and lies as the structure asks for, and it is
        // only read while it is there.
        let answer = unsafe {
            GetAdaptersAddresses(family, GAA_FLAG_INCLUDE_GATEWAYS, None, Some(first), &mut size)
        };
        if answer == 0 {
            return unsafe { places(first) }.into_iter().next().ok_or("no home network".into());
        }
    }
    Err("Windows does not name its networks".into())
}

/// # Safety
/// `next` begins the list that Windows wrote, or is null.
unsafe fn places(mut next: *const IP_ADAPTER_ADDRESSES_LH) -> Vec<Place> {
    let mut found = Vec::new();
    while let Some(adapter) = unsafe { next.as_ref() } {
        next = adapter.Next;
        if adapter.OperStatus != IfOperStatusUp || adapter.FirstGatewayAddress.is_null() {
            continue;
        }
        let mut address = adapter.FirstUnicastAddress;
        while let Some(each) = unsafe { address.as_ref() } {
            address = each.Next;
            let Some(socket) = (unsafe { each.Address.lpSockaddr.cast::<SOCKADDR_IN>().as_ref() })
            else {
                continue;
            };
            let bytes = unsafe { socket.sin_addr.S_un.S_addr.to_ne_bytes() };
            let place = Place { address: bytes.into(), network_bits: each.OnLinkPrefixLength };
            if place.address.is_private() {
                found.push((adapter.Ipv4Metric, place));
            }
        }
    }
    // The one that Windows itself likes best.
    found.sort_by_key(|(metric, _)| *metric);
    found.into_iter().map(|(_, place)| place).collect()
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
    fn what_windows_says_is_private() {
        // A PC without a network is no mistake.
        if let Ok(place) = find() {
            assert!(place.address.is_private());
        }
    }
}
