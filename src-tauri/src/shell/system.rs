//! Which Windows this is.

use windows_registry::LOCAL_MACHINE;

const WINDOWS: &str = r"SOFTWARE\Microsoft\Windows NT\CurrentVersion";

/// Such as 26100.4202, as `winver` shows it.
pub fn version() -> Option<String> {
    let facts = LOCAL_MACHINE.open(WINDOWS).ok()?;
    let build = facts.get_string("CurrentBuildNumber").ok()?;
    let revision = facts.get_u32("UBR").ok();
    Some(revision.map_or_else(|| build.clone(), |revision| format!("{build}.{revision}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_says_which_build_it_is() {
        let build = version().unwrap();
        assert!(build.chars().all(|letter| letter.is_ascii_digit() || letter == '.'), "{build}");
    }
}
