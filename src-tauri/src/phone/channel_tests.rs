use super::*;

fn greeting(salt: u8) -> Greeting {
    Greeting { identifier: [7; IDENTIFIER], salt: [salt; SALT] }
}

fn channel(key: u8, theirs: u8, ours: u8) -> Channel {
    Channel::new(&[key; KEY], &greeting(theirs), &[ours; SALT]).unwrap()
}

/// The program and the phone at the two ends of one connection.
fn both() -> (Channel, Channel) {
    (channel(1, 2, 3), channel(1, 2, 3).turned())
}

#[test]
fn both_sides_understand_each_other() {
    let (mut program, mut phone) = both();
    for words in [&b"play"[..], b"", b"pause"] {
        let sealed = phone.seal(words).unwrap();
        assert_eq!(program.open(&sealed).unwrap(), words);
        let sealed = program.seal(words).unwrap();
        assert_eq!(phone.open(&sealed).unwrap(), words);
    }
}

#[test]
fn the_same_words_never_look_the_same() {
    let (_, mut phone) = both();
    assert_ne!(phone.seal(b"play").unwrap(), phone.seal(b"play").unwrap());
}

#[test]
fn nothing_is_taken_twice_or_out_of_its_order() {
    let (mut program, mut phone) = both();
    let (first, second) = (phone.seal(b"one").unwrap(), phone.seal(b"two").unwrap());
    assert!(program.open(&first).is_some());
    assert!(program.open(&first).is_none(), "said again");
    let (mut program, _) = both();
    assert!(program.open(&second).is_none(), "the first one is missing");
}

#[test]
fn what_was_changed_is_not_opened() {
    let (_, mut phone) = both();
    let sealed = phone.seal(b"play").unwrap();
    for place in 0..sealed.len() {
        let mut changed = sealed.clone();
        changed[place] ^= 1;
        assert!(both().0.open(&changed).is_none(), "byte {place}");
    }
    assert!(both().0.open(&sealed[..sealed.len() - 1]).is_none());
    assert!(both().0.open(&[]).is_none());
}

#[test]
fn another_key_connection_or_direction_opens_nothing() {
    let (mut program, mut phone) = both();
    let sealed = phone.seal(b"play").unwrap();
    assert!(channel(9, 2, 3).open(&sealed).is_none(), "another key");
    assert!(channel(1, 9, 3).open(&sealed).is_none(), "another number of the phone");
    assert!(channel(1, 2, 9).open(&sealed).is_none(), "another number of the program");
    let own = program.seal(b"play").unwrap();
    assert!(both().0.open(&own).is_none(), "its own words sent back");
}

#[test]
fn a_greeting_has_one_length_and_one_version() {
    let whole = [&[1u8][..], &[7; IDENTIFIER], &[2; SALT]].concat();
    assert_eq!(Greeting::read(&whole, 1).unwrap().identifier, [7; IDENTIFIER]);
    assert!(Greeting::read(&whole, 2).is_none());
    assert!(Greeting::read(&whole[..whole.len() - 1], 1).is_none());
    assert!(Greeting::read(&[whole.clone(), vec![0]].concat(), 1).is_none());
    assert!(Greeting::read(&[], 1).is_none());
}

/// `tests/phoneChannel.test.ts` has the same numbers: both sides were written apart.
#[test]
fn it_is_the_encryption_that_the_page_has() {
    let mut phone = channel(1, 2, 3).turned();
    let sealed = phone.seal(b"play").unwrap();
    let text: String = sealed.iter().map(|byte| format!("{byte:02x}")).collect();
    assert_eq!(text, include_str!("../../../tests/phone-words.txt").trim());
}
