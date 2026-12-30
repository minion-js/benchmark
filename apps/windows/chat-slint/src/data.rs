use std::path::PathBuf;

use serde::{Deserialize, de::DeserializeOwned};

pub const STREAM_CHAT: u32 = 1;

#[derive(Clone, Deserialize)]
pub struct Person {
    pub name: String,
    pub avatar: String,
}

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Chat {
    pub id: u32,
    pub title: String,
    pub avatar: String,
    pub is_group: bool,
    pub preview: String,
    pub time: i64,
    pub unread: u32,
}

#[derive(Clone, Deserialize)]
pub struct Message {
    pub id: u32,
    /// 0 is the user
    pub author: u32,
    pub time: i64,
    #[serde(flatten)]
    pub content: Content,
}

#[derive(Clone, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Content {
    Text {
        text: String,
    },
    Emoji {
        text: String,
    },
    Reply {
        text: String,
        #[serde(rename = "replyTo")]
        reply_to: u32,
    },
    Link {
        text: String,
        link: Link,
    },
    Photo {
        photo: Photo,
    },
    Video {
        video: Video,
    },
    Voice {
        voice: Voice,
    },
    Sticker {
        sticker: Sticker,
    },
}

#[derive(Clone, Deserialize)]
pub struct Link {
    pub url: String,
    pub site: String,
    pub title: String,
    pub description: String,
    pub image: String,
}

#[derive(Clone, Deserialize)]
pub struct Photo {
    pub file: String,
    pub width: u32,
    pub height: u32,
}

#[derive(Clone, Deserialize)]
pub struct Video {
    pub file: String,
    pub poster: String,
    pub width: u32,
    pub height: u32,
    pub seconds: f64,
}

#[derive(Clone, Deserialize)]
pub struct Voice {
    pub file: String,
    pub seconds: f64,
    pub wave: Vec<u8>,
}

#[derive(Clone, Deserialize)]
pub struct Sticker {
    pub file: String,
}

impl Message {
    pub fn text(&self) -> &str {
        match &self.content {
            Content::Text { text }
            | Content::Emoji { text }
            | Content::Reply { text, .. }
            | Content::Link { text, .. } => text,
            _ => "",
        }
    }

    /// The line that a quote shows.
    pub fn summary(&self) -> &str {
        match &self.content {
            Content::Photo { .. } => "Photo",
            Content::Video { .. } => "Video",
            Content::Voice { .. } => "Voice message",
            Content::Sticker { .. } => "Sticker",
            _ => self.text(),
        }
    }

    pub fn has_bubble(&self) -> bool {
        matches!(
            self.content,
            Content::Text { .. }
                | Content::Reply { .. }
                | Content::Link { .. }
                | Content::Voice { .. }
        )
    }
}

fn read<T: DeserializeOwned>(name: &str) -> T {
    let folder: PathBuf = std::env::current_exe().unwrap().with_file_name("data");
    let bytes = std::fs::read(folder.join(name)).unwrap();

    serde_json::from_slice(&bytes).unwrap()
}

pub fn load_people() -> Vec<Person> {
    read("people.json")
}

pub fn load_chats() -> Vec<Chat> {
    read("chats.json")
}

pub fn load_messages(chat: u32) -> Vec<Message> {
    read(&format!("messages/{chat}.json"))
}
