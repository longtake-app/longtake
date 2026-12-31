//! The conversation with one mpv: a line of JSON for every command, reply and event.

use std::collections::HashMap;
use std::sync::atomic::{AtomicI64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde_json::{json, Value};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader, ReadHalf, WriteHalf};
use tokio::net::windows::named_pipe::{ClientOptions, NamedPipeClient};
use tokio::sync::{mpsc, oneshot};

use super::configuration::EngineConfiguration;

const SUCCESS: &str = "success";

type Waiting = Mutex<HashMap<i64, oneshot::Sender<Result<Value, String>>>>;

pub struct Connection {
    lines: mpsc::UnboundedSender<String>,
    waiting: Arc<Waiting>,
    next_request: AtomicI64,
    reply_timeout: Duration,
}

impl Connection {
    /// Everything mpv says that is not a reply comes out of the receiver, which ends with mpv.
    pub async fn open(
        pipe_name: &str,
        configuration: &EngineConfiguration,
    ) -> Result<(Self, mpsc::UnboundedReceiver<Value>), String> {
        let pipe = reach(pipe_name, configuration).await?;
        let (reader, writer) = tokio::io::split(pipe);
        let (lines, outgoing) = mpsc::unbounded_channel();
        let (events, incoming) = mpsc::unbounded_channel();
        let waiting = Arc::new(Waiting::default());
        tokio::spawn(write_lines(writer, outgoing));
        tokio::spawn(read_lines(reader, events, waiting.clone()));
        let connection = Self {
            lines,
            waiting,
            next_request: AtomicI64::new(1),
            reply_timeout: configuration.reply_timeout(),
        };
        Ok((connection, incoming))
    }

    pub async fn ask(&self, command: &[Value]) -> Result<Value, String> {
        let request = self.next_request.fetch_add(1, Ordering::Relaxed);
        let (answer, reply) = oneshot::channel();
        self.waiting.lock().unwrap().insert(request, answer);
        self.send(json!({ "command": command, "request_id": request }))?;
        let waited = tokio::time::timeout(self.reply_timeout, reply).await;
        self.waiting.lock().unwrap().remove(&request);
        match waited {
            Ok(Ok(answer)) => answer,
            Ok(Err(_)) => Err("the engine has ended".to_string()),
            Err(_) => Err("the engine did not answer in time".to_string()),
        }
    }

    pub fn observe(&self, properties: &[String]) -> Result<(), String> {
        properties.iter().enumerate().try_for_each(|(position, property)| {
            self.send(json!({ "command": ["observe_property", position + 1, property] }))
        })
    }

    fn send(&self, message: Value) -> Result<(), String> {
        self.lines.send(message.to_string()).map_err(|_| "the engine has ended".to_string())
    }
}

/// The pipe is there only a moment after the program has started.
async fn reach(
    pipe_name: &str,
    configuration: &EngineConfiguration,
) -> Result<NamedPipeClient, String> {
    let mut problem = String::new();
    for _ in 0..configuration.connect_attempts {
        match ClientOptions::new().open(pipe_name) {
            Ok(pipe) => return Ok(pipe),
            Err(error) => problem = error.to_string(),
        }
        tokio::time::sleep(configuration.connect_pause()).await;
    }
    Err(format!("the engine could not be reached: {problem}"))
}

async fn write_lines(
    mut pipe: WriteHalf<NamedPipeClient>,
    mut outgoing: mpsc::UnboundedReceiver<String>,
) {
    while let Some(line) = outgoing.recv().await {
        if pipe.write_all(format!("{line}\n").as_bytes()).await.is_err() {
            break;
        }
    }
}

async fn read_lines(
    pipe: ReadHalf<NamedPipeClient>,
    events: mpsc::UnboundedSender<Value>,
    waiting: Arc<Waiting>,
) {
    let mut lines = BufReader::new(pipe).split(b'\n');
    while let Ok(Some(line)) = lines.next_segment().await {
        // Names of files need not be valid text.
        let Ok(message) = serde_json::from_str::<Value>(&String::from_utf8_lossy(&line)) else {
            continue;
        };
        if message.get("event").is_some() {
            if events.send(message).is_err() {
                break;
            }
        } else {
            settle(message, &waiting);
        }
    }
    waiting.lock().unwrap().clear();
}

fn settle(reply: Value, waiting: &Waiting) {
    let request = reply.get("request_id").and_then(Value::as_i64).unwrap_or_default();
    let Some(answer) = waiting.lock().unwrap().remove(&request) else { return };
    let error = reply.get("error").and_then(Value::as_str).unwrap_or(SUCCESS);
    let _ = answer.send(match error {
        SUCCESS => Ok(reply.get("data").cloned().unwrap_or(Value::Null)),
        problem => Err(problem.to_string()),
    });
}
