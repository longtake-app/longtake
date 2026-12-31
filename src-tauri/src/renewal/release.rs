//! What a channel says is new, and the proof that an installer is ours and is what it says.

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use minisign_verify::{PublicKey, Signature};
use semver::Version;
use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct Release {
    pub version: Version,
    pub address: String,
    pub signature: String,
}

impl Release {
    pub fn read(text: &[u8]) -> Result<Self, String> {
        serde_json::from_slice(text).map_err(|problem| problem.to_string())
    }

    /// Newer than what is there. Nobody is taken back to an older one, and nobody who did not ask
    /// for it gets one that is still being tried.
    pub fn is_wanted(&self, installed: &Version, takes_beta: bool) -> bool {
        self.version > *installed && (takes_beta || self.version.pre.is_empty())
    }

    /// The signature covers the bytes and the name of the file, and the name holds the version: an
    /// old installer cannot be passed off as a new one.
    pub fn prove(&self, installer: &[u8], public_key: &str) -> Result<(), String> {
        let key = PublicKey::decode(&plain(public_key)?).map_err(|problem| problem.to_string())?;
        let text = plain(&self.signature)?;
        let signature = Signature::decode(&text).map_err(|problem| problem.to_string())?;
        key.verify(installer, &signature, false).map_err(|problem| problem.to_string())?;
        if !signature.trusted_comment().contains(&format!("_{}_", self.version)) {
            return Err("the installer is of another version than it says".to_string());
        }
        Ok(())
    }
}

/// Keys and signatures travel as one line.
fn plain(line: &str) -> Result<String, String> {
    let bytes = STANDARD.decode(line.trim()).map_err(|problem| problem.to_string())?;
    String::from_utf8(bytes).map_err(|problem| problem.to_string())
}
