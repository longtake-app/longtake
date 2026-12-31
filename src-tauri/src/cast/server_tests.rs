use super::*;
use crate::storage::test_folder::TestFolder;

fn ask(address: &str, more: &str) -> (String, Vec<u8>) {
    let rest = address.strip_prefix("http://").unwrap();
    let (host, path) = rest.split_once('/').unwrap();
    let mut line = TcpStream::connect(host).unwrap();
    write!(line, "GET /{path} HTTP/1.1\r\nHost: pc\r\n{more}\r\n").unwrap();
    let mut answer = Vec::new();
    line.read_to_end(&mut answer).unwrap();
    let end = answer.windows(4).position(|each| each == b"\r\n\r\n").unwrap() + 4;
    (String::from_utf8_lossy(&answer[..end]).into_owned(), answer[end..].to_vec())
}

fn open(folder: &TestFolder, visitor: Ipv4Addr) -> Server {
    let film = folder.0.join("film.mp4");
    std::fs::write(&film, b"0123456789").unwrap();
    let supply = Supply::Original("video/mp4".into());
    Server::open(Offer { film: film.to_string_lossy().into(), supply }, visitor).unwrap()
}

#[test]
fn a_television_gets_the_whole_film_or_the_part_it_asks_for() {
    let folder = TestFolder::new("cast-server");
    let server = open(&folder, Ipv4Addr::LOCALHOST);
    let (head, whole) = ask(&server.address, "");
    assert!(head.starts_with("HTTP/1.1 200") && head.contains("Content-Type: video/mp4"));
    assert_eq!(whole, b"0123456789");
    let (head, part) = ask(&server.address, "Range: bytes=3-5\r\n");
    assert!(head.starts_with("HTTP/1.1 206") && head.contains("bytes 3-5/10"));
    assert_eq!(part, b"345");
    assert_eq!(ask(&server.address, "range: bytes=8-\r\n").1, b"89");
    assert!(ask(&server.address, "Range: bytes=50-\r\n").0.starts_with("HTTP/1.1 416"));
}

#[test]
fn nothing_else_is_given_and_nothing_afterwards() {
    let folder = TestFolder::new("cast-closed");
    let server = open(&folder, Ipv4Addr::LOCALHOST);
    let (host, _) = server.address.rsplit_once('/').unwrap();
    for path in ["", "film.mp4", "../film.mp4", "00000000000000000000000000000000"] {
        assert!(ask(&format!("{host}/{path}"), "").0.starts_with("HTTP/1.1 404"), "{path}");
    }
    let place = host.strip_prefix("http://").unwrap().to_string();
    drop(server);
    std::thread::sleep(Duration::from_millis(100));
    assert!(TcpStream::connect(place).is_err(), "the door is closed again");
}

#[test]
fn an_address_is_new_every_time() {
    let folder = TestFolder::new("cast-secret");
    let (one, other) = (open(&folder, Ipv4Addr::LOCALHOST), open(&folder, Ipv4Addr::LOCALHOST));
    let path = |server: &Server| server.address.rsplit_once('/').unwrap().1.to_string();
    assert_eq!(path(&one).len(), 32);
    assert_ne!(path(&one), path(&other));
}
