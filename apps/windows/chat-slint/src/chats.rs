use std::{
    cell::RefCell,
    rc::{Rc, Weak},
};

use slint::{Model, ModelNotify, ModelTracker};

use crate::{ChatItem, data::Chat, images::Images, time::format_time};

const AVATAR_SIZE: u32 = 48;

/// The rows of the chat list. An avatar is requested when its row is built.
pub struct ChatRows {
    chats: RefCell<Vec<Chat>>,
    images: Rc<Images>,
    scale: f32,
    notify: ModelNotify,
    this: Weak<Self>,
}

impl ChatRows {
    pub fn new(chats: Vec<Chat>, images: Rc<Images>, scale: f32) -> Rc<Self> {
        Rc::new_cyclic(|this| Self {
            chats: chats.into(),
            images,
            scale,
            notify: ModelNotify::default(),
            this: this.clone(),
        })
    }

    pub fn open(&self, id: u32) -> Chat {
        let row = self
            .chats
            .borrow()
            .iter()
            .position(|chat| chat.id == id)
            .unwrap();
        self.chats.borrow_mut()[row].unread = 0;
        self.notify.row_changed(row);

        self.chats.borrow()[row].clone()
    }
}

impl Model for ChatRows {
    type Data = ChatItem;

    fn row_count(&self) -> usize {
        self.chats.borrow().len()
    }

    fn row_data(&self, row: usize) -> Option<ChatItem> {
        let chat = self.chats.borrow().get(row)?.clone();
        let size = (AVATAR_SIZE as f32 * self.scale) as u32;
        let this = self.this.clone();
        let avatar = self.images.get(&chat.avatar, (size, size), move || {
            if let Some(this) = this.upgrade() {
                this.notify.row_changed(row);
            }
        });

        Some(ChatItem {
            id: chat.id as i32,
            title: chat.title.into(),
            preview: chat.preview.into(),
            time: format_time(chat.time).into(),
            unread: chat.unread as i32,
            avatar,
        })
    }

    fn model_tracker(&self) -> &dyn ModelTracker {
        &self.notify
    }
}
