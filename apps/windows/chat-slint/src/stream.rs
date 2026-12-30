use futures_util::StreamExt;
use serde::Deserialize;
use tokio_tungstenite::{connect_async, tungstenite::Message as Frame};

use crate::data::Message;

const STREAM_URL: &str = "ws://127.0.0.1:8787/stream";

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum StreamEvent {
    Message { message: Message },
    Typing { author: Option<u32> },
}

/// Passes on every event until the server closes the connection.
pub async fn read_stream(on_event: impl Fn(StreamEvent)) {
    let Ok((mut socket, _)) = connect_async(STREAM_URL).await else {
        return;
    };

    while let Some(Ok(frame)) = socket.next().await {
        if let Frame::Text(text) = frame {
            on_event(serde_json::from_str(&text).unwrap());
        }
    }
}
