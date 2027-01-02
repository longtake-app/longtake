//! Which macOS this is.

use std::process::Command;

/// Such as 15.2, as "About This Mac" shows it.
pub fn version() -> Option<String> {
    let answer = Command::new("/usr/bin/sw_vers").arg("-productVersion").output().ok()?;
    let version = String::from_utf8_lossy(&answer.stdout).trim().to_string();
    (!version.is_empty()).then_some(version)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_system_says_which_version_it_is() {
        let version = version().unwrap();
        assert!(
            version.chars().all(|letter| letter.is_ascii_digit() || letter == '.'),
            "{version}"
        );
    }
}
