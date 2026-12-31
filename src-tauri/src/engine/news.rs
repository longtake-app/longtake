//! What the page is told. mpv reports the position with every frame, far more often than a page
//! has to be drawn, so changes are gathered and only the latest of each is passed on.

use serde::Serialize;
use serde_json::{Map, Value};

pub const NEWS: &str = "engine-news";
pub const ENDED: &str = "engine-ended";

#[derive(Clone, Debug, Default, Serialize, PartialEq)]
pub struct News {
    pub properties: Map<String, Value>,
    pub events: Vec<Value>,
}

impl News {
    /// True when the page should hear of it at once: an event says that something happened.
    pub fn add(&mut self, message: Value) -> bool {
        if message.get("event").and_then(Value::as_str) != Some("property-change") {
            self.events.push(message);
            return true;
        }
        if let Some(name) = message.get("name").and_then(Value::as_str) {
            let value = message.get("data").cloned().unwrap_or(Value::Null);
            self.properties.insert(name.to_string(), value);
        }
        false
    }

    /// Everything gathered since the last time; None when there is nothing to tell.
    pub fn take(&mut self) -> Option<Self> {
        let is_empty = self.properties.is_empty() && self.events.is_empty();
        (!is_empty).then(|| std::mem::take(self))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn change(name: &str, data: Value) -> Value {
        json!({ "event": "property-change", "name": name, "data": data })
    }

    #[test]
    fn only_the_latest_value_is_told() {
        let mut news = News::default();
        assert!(!news.add(change("time-pos", json!(1.0))));
        assert!(!news.add(change("time-pos", json!(1.04))));
        let told = news.take().unwrap();
        assert_eq!(told.properties["time-pos"], json!(1.04));
        assert_eq!(news.take(), None);
    }

    #[test]
    fn an_event_is_told_at_once_with_what_changed_before_it() {
        let mut news = News::default();
        news.add(change("path", json!("a.mkv")));
        assert!(news.add(json!({ "event": "file-loaded" })));
        let told = news.take().unwrap();
        assert_eq!(told.properties.len(), 1);
        assert_eq!(told.events.len(), 1);
    }

    #[test]
    fn a_property_that_is_gone_is_told_as_nothing() {
        let mut news = News::default();
        news.add(json!({ "event": "property-change", "name": "duration" }));
        assert_eq!(news.take().unwrap().properties["duration"], Value::Null);
    }
}
