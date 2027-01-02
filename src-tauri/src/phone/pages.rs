//! Reads what a browser asks, and gives it the files of the page and nothing else.

use std::collections::HashMap;

use tokio::io::{AsyncRead, AsyncReadExt};

use super::configuration::shipped;

/// The page itself. Its other files lie where the build puts them.
pub const PAGE: &str = "phone.html";
const FILES: &str = "/assets/";
pub const TALK: &str = "/talk";
const END: &[u8] = b"\r\n\r\n";
const PIECE: usize = 1024;

#[derive(Debug)]
pub struct Head {
    pub path: String,
    values: HashMap<String, String>,
}

impl Head {
    pub fn value(&self, name: &str) -> &str {
        self.values.get(name).map_or("", String::as_str)
    }

    /// Plain reading, and whatever is unusual is refused: two values of one name, a path with
    /// anything but letters, or a body.
    fn read(text: &str) -> Option<Self> {
        let mut lines = text.split("\r\n");
        let mut first = lines.next()?.split(' ');
        let (method, path, version) = (first.next()?, first.next()?, first.next()?);
        if method != "GET" || version != "HTTP/1.1" || first.next().is_some() {
            return None;
        }
        let mut values = HashMap::new();
        for line in lines.take_while(|line| !line.is_empty()) {
            let (name, value) = line.split_once(':')?;
            let former = values.insert(name.to_ascii_lowercase(), value.trim().to_string());
            if former.is_some() {
                return None;
            }
        }
        let has_body =
            ["content-length", "transfer-encoding"].iter().any(|name| values.contains_key(*name));
        (!has_body).then(|| Self { path: path.to_string(), values })
    }
}

/// None as soon as it is too long, or more than a head comes.
pub async fn read_head(visitor: &mut (impl AsyncRead + Unpin)) -> Option<Head> {
    let mut held = Vec::new();
    let mut piece = [0; PIECE];
    while held.len() < shipped().longest_head {
        let count = visitor.read(&mut piece).await.ok().filter(|count| *count > 0)?;
        held.extend_from_slice(&piece[..count]);
        if let Some(end) = held.windows(END.len()).position(|each| each == END) {
            let is_all = held.len() == end + END.len();
            return is_all
                .then_some(())
                .and_then(|()| Head::read(std::str::from_utf8(&held[..end]).ok()?));
        }
    }
    None
}

/// The name of the file within the program, and its kind.
pub fn file_of(path: &str) -> Option<(String, &'static str)> {
    let name = match path {
        "/" => PAGE,
        _ => {
            let name = path.strip_prefix(FILES)?;
            let is_usual = |byte: u8| byte.is_ascii_alphanumeric() || b"-_.".contains(&byte);
            if !name.bytes().all(is_usual) || name.contains("..") {
                return None;
            }
            path.trim_start_matches('/')
        }
    };
    let (_, ending) = name.rsplit_once('.')?;
    let is_page = ending == "html";
    let kind = shipped().kinds.get(ending).filter(|_| is_page == (name == PAGE))?;
    Some((name.to_string(), kind))
}

/// The page may load its own files, talk to this door, and nothing beyond that.
pub fn head_of(status: &str, kind: &str, length: usize, own: &str) -> String {
    format!(
        "HTTP/1.1 {status}\r\n\
         Content-Type: {kind}\r\n\
         Content-Length: {length}\r\n\
         Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; \
         font-src 'self'; img-src 'self' blob: data:; connect-src ws://{own}; base-uri 'none'; \
         form-action 'none'; frame-ancestors 'none'\r\n\
         X-Content-Type-Options: nosniff\r\n\
         X-Frame-Options: DENY\r\n\
         Referrer-Policy: no-referrer\r\n\
         Cross-Origin-Resource-Policy: same-origin\r\n\
         Cache-Control: no-store\r\n\
         Connection: close\r\n\r\n"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_files_of_the_page_are_given() {
        assert_eq!(file_of("/").unwrap().0, PAGE);
        assert_eq!(file_of("/assets/phone-a1_B.js").unwrap().0, "assets/phone-a1_B.js");
        for path in [
            "/index.html",
            "/phone.html",
            "/assets/index.html",
            "/assets/../index.html",
            "/assets/..%2findex.html",
            "/assets/a/b.js",
            "/assets/a.js?b",
            "/assets/a.map",
            "/assets/",
            "//assets/a.js",
            "C:\\a.js",
            "",
        ] {
            assert!(file_of(path).is_none(), "{path}");
        }
    }

    #[test]
    fn an_unusual_request_is_refused() {
        let good = "GET / HTTP/1.1\r\nHost: a";
        assert_eq!(Head::read(good).unwrap().value("host"), "a");
        for text in [
            "POST / HTTP/1.1\r\nHost: a",
            "GET / HTTP/1.0\r\nHost: a",
            "GET / / HTTP/1.1\r\nHost: a",
            "GET / HTTP/1.1\r\nHost: a\r\nhost: b",
            "GET / HTTP/1.1\r\nHost: a\r\nContent-Length: 1",
            "GET / HTTP/1.1\r\nHost: a\r\nTransfer-Encoding: chunked",
            "GET / HTTP/1.1\r\nnonsense",
            "GET",
            "",
        ] {
            assert!(Head::read(text).is_none(), "{text}");
        }
    }

    #[tokio::test]
    async fn a_head_without_an_end_is_given_up() {
        let endless = vec![b'a'; 2 * shipped().longest_head];
        assert!(read_head(&mut &endless[..]).await.is_none());
        assert!(read_head(&mut &b"GET / HTTP/1.1\r\n\r\nmore"[..]).await.is_none());
        assert!(read_head(&mut &b"GET / HTTP/1.1\r\n\r\n"[..]).await.is_some());
    }
}
