//! The way from a browser to this PC: WebRTC, which every phone has, in its smallest form.
//!
//! A browser only connects to an address in a home from a page with a certificate in this way. Two
//! sides usually find each other through a server. Here the code on the screen already says all of
//! it, so there is none: where the PC is, the secret it answers to, and the fingerprint of its
//! certificate. The browser refuses any other PC that should answer in its place.

use std::net::{Ipv4Addr, SocketAddr, SocketAddrV4};
use std::sync::Arc;
use std::time::Instant;

use str0m::channel::{ChannelConfig, ChannelId};
use str0m::config::DtlsVersion;
use str0m::crypto::dtls::DtlsCert;
use str0m::crypto::{from_feature_flags, CryptoProvider, Fingerprint};
use str0m::ice::IceCreds;
use str0m::net::Protocol;
use str0m::{Candidate, Rtc};

use super::channel::random;
use super::configuration::shipped;

const SECRET: usize = 16;
const FINGERPRINT: usize = 32;
/// Both sides know it, and it says nothing. The secret is the password.
const NAME: &str = "longtake";
/// The only channel, which both sides open by themselves.
const CHANNEL: u16 = 0;

/// Made anew whenever the door opens, and gone with it.
pub struct Tunnel {
    own: SocketAddrV4,
    secret: [u8; SECRET],
    certificate: DtlsCert,
    fingerprint: [u8; FINGERPRINT],
    provider: Arc<CryptoProvider>,
}

impl Tunnel {
    pub fn new(own: SocketAddrV4) -> Result<Self, String> {
        let provider = Arc::new(from_feature_flags());
        let certificate = provider.dtls_provider.generate_certificate();
        let certificate = certificate.ok_or("Windows makes no certificate")?;
        let secret = random()?;
        let mut tunnel = Self { own, secret, certificate, fingerprint: [0; FINGERPRINT], provider };
        let fingerprint = tunnel.gate().direct_api().local_dtls_fingerprint().bytes.clone();
        tunnel.fingerprint = fingerprint.try_into().map_err(|_| "an unknown fingerprint")?;
        Ok(tunnel)
    }

    /// All that the browser of a phone has to know of this PC.
    pub fn bytes(&self) -> Vec<u8> {
        let address: [u8; size_of::<Ipv4Addr>()] = self.own.ip().octets();
        let port = self.own.port().to_be_bytes();
        [&address[..], &port, &self.secret, &self.fingerprint].concat()
    }

    /// Never a connection of its own: it only tells who knows the secret.
    pub fn gate(&self) -> Rtc {
        let secret = self.secret.iter().map(|byte| format!("{byte:02x}")).collect();
        Rtc::builder()
            .set_crypto_provider(self.provider.clone())
            .set_dtls_cert(self.certificate.clone())
            .set_dtls_version(DtlsVersion::Auto)
            // Who the phone is, it proves by its code. Its certificate is new each time.
            .set_fingerprint_verification(false)
            .set_ice_lite(true)
            .set_local_ice_credentials(IceCreds { ufrag: NAME.into(), pass: secret })
            .set_sctp_max_message_size(u32::try_from(shipped().longest_word).unwrap_or(u32::MAX))
            .build(Instant::now())
    }

    /// For one browser that knows the secret, by the name it gave itself.
    pub fn connection(&self, name: &str) -> Option<(Rtc, ChannelId)> {
        let mut rtc = self.gate();
        let own = Candidate::host(SocketAddr::V4(self.own), Protocol::Udp).ok()?;
        rtc.add_local_candidate(own)?;
        let mut connection = rtc.direct_api();
        // This side never calls by itself, so it needs no password of the other one.
        let theirs = IceCreds { ufrag: name.into(), pass: String::new() };
        connection.set_remote_ice_credentials(theirs);
        let unasked = Fingerprint { hash_func: "sha-256".into(), bytes: vec![0; FINGERPRINT] };
        connection.set_remote_fingerprint(unasked);
        connection.set_ice_controlling(false);
        connection.start_dtls(false).ok()?;
        connection.start_sctp(false);
        let channel = ChannelConfig { negotiated: Some(CHANNEL), ..ChannelConfig::default() };
        let channel = connection.create_data_channel(channel);
        Some((rtc, channel))
    }
}
