//! The only way out to the network, and only when the person pressed something that needs it.

use std::io::Read;
use std::time::Duration;

use serde::Deserialize;
use ureq::tls::{RootCerts, TlsConfig, TlsProvider};
use ureq::{Agent, Error};

use crate::configuration::shipped;

const PIECE_BYTES: usize = 64 * 1024;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebConfiguration {
    user_agent: String,
    timeout_seconds: u64,
    largest_bytes: u64,
    hosts: Vec<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Problem {
    /// There is nothing at the address.
    Missing,
    Other(String),
}

impl From<Problem> for String {
    fn from(problem: Problem) -> Self {
        match problem {
            Problem::Missing => "there is nothing at this address".to_string(),
            Problem::Other(text) => text,
        }
    }
}

pub fn fetch(address: &str) -> Result<Vec<u8>, Problem> {
    fetch_telling(address, |_| ())
}

/// The same, and tells with every piece which share of the whole is there.
pub fn fetch_telling(address: &str, tell: impl Fn(f64)) -> Result<Vec<u8>, Problem> {
    let client = client_for(address)?;
    let mut answer = client.get(address).call().map_err(explain)?;
    let whole = answer.body().content_length().filter(|length| *length > 0);
    let largest = shipped().web.largest_bytes;
    let mut body = answer.body_mut().with_config().limit(largest).reader();
    let (mut fetched, mut piece) = (Vec::new(), vec![0; PIECE_BYTES]);
    loop {
        let length =
            body.read(&mut piece).map_err(|problem| Problem::Other(problem.to_string()))?;
        if length == 0 {
            return Ok(fetched);
        }
        fetched.extend_from_slice(&piece[..length]);
        if let Some(whole) = whole {
            tell(fetched.len() as f64 / whole as f64);
        }
    }
}

/// How large the file at the address is, without fetching it.
pub fn size_of(address: &str) -> Result<Option<u64>, Problem> {
    let answer = client_for(address)?.head(address).call().map_err(explain)?;
    let length = answer.headers().get("content-length");
    Ok(length.and_then(|length| length.to_str().ok()?.parse().ok()))
}

fn client_for(address: &str) -> Result<Agent, Problem> {
    let configuration = &shipped().web;
    if !is_known(address) {
        return Err(Problem::Other(format!("\"{address}\" is not a place to fetch from")));
    }
    let secure = TlsConfig::builder()
        .provider(TlsProvider::NativeTls)
        .root_certs(RootCerts::PlatformVerifier)
        .build();
    Ok(Agent::config_builder()
        .https_only(true)
        .tls_config(secure)
        .user_agent(&configuration.user_agent)
        .timeout_global(Some(Duration::from_secs(configuration.timeout_seconds)))
        .build()
        .into())
}

fn explain(problem: Error) -> Problem {
    match problem {
        Error::StatusCode(404) => Problem::Missing,
        Error::StatusCode(403 | 429) => {
            Problem::Other("GitHub wants a pause: too many questions in one hour".to_string())
        }
        other => Problem::Other(other.to_string()),
    }
}

/// An address on one of the hosts of the configuration, without anything that a browser or a
/// command line could read as more than an address.
pub fn is_known(address: &str) -> bool {
    let Some((host, _)) = address.strip_prefix("https://").and_then(|rest| rest.split_once('/'))
    else {
        return false;
    };
    let is_plain = |letter: char| letter.is_ascii_alphanumeric() || "-._~/:+%#".contains(letter);
    shipped().web.hosts.iter().any(|known| known == host) && address.chars().all(is_plain)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_hosts_of_the_configuration_are_asked() {
        assert!(is_known("https://github.com/mpv-player/mpv/wiki/User-Scripts"));
        for address in [
            "http://github.com/one/two",
            "https://github.com.example.com/one",
            "https://example.com/one",
            "https://github.com",
            "https://github.com/one\" & calc",
            "file:///C:/Windows/win.ini",
        ] {
            assert!(!is_known(address), "{address}");
            assert!(fetch(address).is_err(), "{address}");
        }
    }
}
