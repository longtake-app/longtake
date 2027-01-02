//! What Windows says about the networks this PC is in.

use windows::Win32::NetworkManagement::IpHelper::{
    GetAdaptersAddresses, GAA_FLAG_INCLUDE_GATEWAYS, IP_ADAPTER_ADDRESSES_LH,
};
use windows::Win32::NetworkManagement::Ndis::IfOperStatusUp;
use windows::Win32::Networking::WinSock::{AF_INET, SOCKADDR_IN};

use super::network::Place;

/// Windows asks for room for about 15 kB and says when it needs more.
const ROOM: u32 = 32 * 1024;
const TRIES: usize = 4;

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
