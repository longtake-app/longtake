//! What macOS says about the networks this computer is in.

use std::ffi::CStr;
use std::net::{Ipv4Addr, UdpSocket};

use super::network::Place;

/// Cables and Wi-Fi. Tunnels and virtual machines have other names.
const REAL_ADAPTERS: &[u8] = b"en";
/// An address that belongs to nobody: it is only asked which way would lead there.
const ANYWHERE: (Ipv4Addr, u16) = (Ipv4Addr::new(192, 0, 2, 1), 9);

/// The adapter that leads to the internet, else the first one that is in a home network. An
/// address that is open to the whole internet is never taken.
pub fn find() -> Result<Place, String> {
    let places = places()?;
    let liked = way_out();
    let best = places.iter().find(|place| Some(place.address) == liked);
    best.or(places.first()).copied().ok_or("no home network".into())
}

/// Nothing is sent.
fn way_out() -> Option<Ipv4Addr> {
    let socket = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).ok()?;
    socket.connect(ANYWHERE).ok()?;
    match socket.local_addr().ok()?.ip() {
        std::net::IpAddr::V4(address) => Some(address),
        std::net::IpAddr::V6(_) => None,
    }
}

fn places() -> Result<Vec<Place>, String> {
    let mut first = std::ptr::null_mut();
    // SAFETY: the system writes a list there, which is read before it is given back.
    unsafe {
        if libc::getifaddrs(&mut first) != 0 {
            return Err(std::io::Error::last_os_error().to_string());
        }
        let found = read(first);
        libc::freeifaddrs(first);
        Ok(found)
    }
}

/// # Safety
/// `next` begins the list that the system wrote, or is null.
unsafe fn read(mut next: *const libc::ifaddrs) -> Vec<Place> {
    let mut found = Vec::new();
    while let Some(adapter) = unsafe { next.as_ref() } {
        next = adapter.ifa_next;
        let is_up = adapter.ifa_flags & libc::IFF_UP as u32 != 0;
        let name = unsafe { CStr::from_ptr(adapter.ifa_name) };
        if !is_up || !name.to_bytes().starts_with(REAL_ADAPTERS) {
            continue;
        }
        let address = unsafe { address_in(adapter.ifa_addr) };
        let mask = unsafe { address_in(adapter.ifa_netmask) };
        if let (Some(address), Some(mask)) = (address.filter(Ipv4Addr::is_private), mask) {
            found.push(Place { address, network_bits: mask.to_bits().count_ones() as u8 });
        }
    }
    found
}

/// # Safety
/// `place` is an address that the system wrote, or null.
unsafe fn address_in(place: *const libc::sockaddr) -> Option<Ipv4Addr> {
    let family = i32::from(unsafe { place.as_ref() }?.sa_family);
    if family != libc::AF_INET {
        return None;
    }
    let socket = unsafe { place.cast::<libc::sockaddr_in>().read_unaligned() };
    Some(socket.sin_addr.s_addr.to_ne_bytes().into())
}
