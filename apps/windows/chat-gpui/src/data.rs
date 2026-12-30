use std::{fs, path::PathBuf, sync::LazyLock};

use gpui::SharedString;
use serde::{Deserialize, de::DeserializeOwned};

const MEDIA_URL: &str = "http://127.0.0.1:8787";

#[derive(Clone, Deserialize)]
pub struct Person {
    pub name: SharedString,
    pub avatar: SharedString,
}

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Chat {
    pub id: u32,
    pub title: SharedString,
    pub avatar: SharedString,
    pub is_group: bool,
    pub preview: SharedString,
    pub time: i64,
    pub unread: u32,
}

#[derive(Clone, Deserialize)]
pub struct Link {
    pub url: SharedString,
    pub site: SharedString,
    pub title: SharedString,
    pub description: SharedString,
    pub image: SharedString,
}

#[derive(Clone, Deserialize)]
pub struct Photo {
    pub file: SharedString,
    pub width: f32,
    pub height: f32,
}

#[derive(Clone, Deserialize)]
pub struct Video {
    pub file: SharedString,
    pub poster: SharedString,
    pub width: f32,
    pub height: f32,
    pub seconds: f32,
}

#[derive(Clone, Deserialize)]
pub struct Voice {
    pub file: SharedString,
    pub seconds: f32,
    pub wave: Vec<f32>,
}

#[derive(Clone, Deserialize)]
pub struct Sticker {
    pub file: SharedString,
}

#[derive(Clone, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Content {
    Text {
        text: SharedString,
    },
    Emoji {
        text: SharedString,
    },
    Reply {
        text: SharedString,
        #[serde(rename = "replyTo")]
        reply_to: usize,
    },
    Link {
        text: SharedString,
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
pub struct Message {
    pub id: usize,
    pub author: usize,
    pub time: i64,
    #[serde(flatten)]
    pub content: Content,
}

impl Message {
    pub fn text(&self) -> SharedString {
        match &self.content {
            Content::Text { text }
            | Content::Emoji { text }
            | Content::Reply { text, .. }
            | Content::Link { text, .. } => text.clone(),
            _ => SharedString::default(),
        }
    }

    pub fn summary(&self) -> SharedString {
        match self.content {
            Content::Photo { .. } => "Photo".into(),
            Content::Video { .. } => "Video".into(),
            Content::Voice { .. } => "Voice message".into(),
            Content::Sticker { .. } => "Sticker".into(),
            _ => self.text(),
        }
    }

    pub fn has_bubble(&self) -> bool {
        !matches!(
            self.content,
            Content::Emoji { .. }
                | Content::Sticker { .. }
                | Content::Photo { .. }
                | Content::Video { .. }
        )
    }
}

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum StreamEvent {
    Message { message: Message },
    Typing { author: Option<usize> },
}

static PEOPLE: LazyLock<Vec<Person>> = LazyLock::new(|| read_json("people.json"));

// the data folder lies beside the executable
fn read_json<T: DeserializeOwned>(name: &str) -> T {
    let mut path: PathBuf = std::env::current_exe().unwrap();
    path.set_file_name("data");
    path.push(name);

    serde_json::from_slice(&fs::read(path).unwrap()).unwrap()
}

pub fn load_chats() -> Vec<Chat> {
    read_json("chats.json")
}

pub fn load_messages(chat: u32) -> Vec<Message> {
    read_json(&format!("messages/{chat}.json"))
}

pub fn person(id: usize) -> &'static Person {
    &PEOPLE[id - 1]
}

pub fn name_of(author: usize) -> SharedString {
    if author == 0 {
        "You".into()
    } else {
        person(author).name.clone()
    }
}

pub fn media_url(file: &str) -> String {
    format!("{MEDIA_URL}/{file}")
}
