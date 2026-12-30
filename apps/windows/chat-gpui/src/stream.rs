use std::thread;

use futures::channel::mpsc::{UnboundedReceiver, unbounded};

use crate::data::StreamEvent;

const STREAM_URL: &str = "ws://127.0.0.1:8787/stream";

pub fn listen() -> UnboundedReceiver<StreamEvent> {
    let (sender, receiver) = unbounded();

    thread::spawn(move || {
        let Ok((mut socket, _)) = tungstenite::connect(STREAM_URL) else {
            return;
        };

        while let Ok(frame) = socket.read() {
            if !frame.is_text() {
                continue;
            }

            let event = serde_json::from_slice(&frame.into_data()).unwrap();

            if sender.unbounded_send(event).is_err() {
                return;
            }
        }
    });

    receiver
}
