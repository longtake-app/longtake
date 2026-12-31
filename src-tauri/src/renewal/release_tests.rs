//! The key was made for this test alone, and its private half is gone.

use semver::Version;

use super::release::Release;

const INSTALLER: &[u8] = b"pretended installer";
const PUBLIC_KEY: &str = concat!(
    "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDFBNjA1QUE4MTBEMjA1MEYKUldR",
    "UEJkSVFxRnBnR25YSHhpM1N6bCt6SGYrOTBWUFdSN3Z2YjQwT2lOUGFPVlhMUFJmc2h2MEoK",
);
const SIGNATURE: &str = concat!(
    "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVRUEJkSVFx",
    "RnBnR21wd1FpSXV1YWZudUIvRzZJK09PViszNmkzVTIzRlAyT0w4a2p5RXpKSGJKNTNRd0hhUnUxWXFz",
    "bzYyUnpRNkVVRkk0VVRpdGgrUFgzMTJUdEpLSHdJPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDox",
    "Nzk4NzA3MTQyCWZpbGU6TG9uZ3Rha2VfMC4yLjBfeDY0LXNldHVwLmV4ZQpuQjVDbDllb1NXalMzZEhr",
    "RHF4OUZzaW9UcDJpNGVySTliZEgvYjAxYitjdmVDSnlFZk1Kd2lRaG9QN2xlMGxTNGhwQ1JQdVVIc3dV",
    "UHZpbG5yazBDUT09Cg==",
);

fn release(version: &str) -> Release {
    Release {
        version: Version::parse(version).unwrap(),
        address: String::new(),
        signature: SIGNATURE.to_string(),
    }
}

fn is_wanted(newest: &str, installed: &str, takes_beta: bool) -> bool {
    release(newest).is_wanted(&Version::parse(installed).unwrap(), takes_beta)
}

#[test]
fn only_what_was_signed_is_put_in() {
    assert_eq!(release("0.2.0").prove(INSTALLER, PUBLIC_KEY), Ok(()));
    assert!(release("0.2.0").prove(b"something else", PUBLIC_KEY).is_err());
    assert!(release("0.2.0").prove(INSTALLER, "").is_err());
    let unsigned = Release { signature: String::new(), ..release("0.2.0") };
    assert!(unsigned.prove(INSTALLER, PUBLIC_KEY).is_err());
}

#[test]
fn an_old_installer_does_not_pass_as_a_new_version() {
    assert!(release("0.3.0").prove(INSTALLER, PUBLIC_KEY).is_err());
    assert!(release("0.2.0-beta.1").prove(INSTALLER, PUBLIC_KEY).is_err());
}

#[test]
fn a_beta_goes_only_to_those_who_asked_and_leads_back_to_the_stable_one() {
    assert!(is_wanted("0.2.0", "0.1.0", false));
    assert!(!is_wanted("0.2.0-beta.1", "0.1.0", false));
    assert!(is_wanted("0.2.0-beta.1", "0.1.0", true));
    assert!(is_wanted("0.2.0-beta.10", "0.2.0-beta.9", true));
    assert!(is_wanted("0.2.0", "0.2.0-beta.10", true));
    assert!(is_wanted("0.2.0", "0.2.0-beta.10", false));
    assert!(!is_wanted("0.1.0", "0.2.0-beta.1", false));
    assert!(!is_wanted("0.1.0", "0.1.0", true));
}

#[test]
fn what_a_channel_answers_is_read() {
    let text = br#"{"version":"0.2.0","address":"https://github.com/a/b","signature":"c"}"#;
    assert_eq!(Release::read(text).unwrap().version, Version::new(0, 2, 0));
    assert!(Release::read(b"<html>").is_err());
}
