use std::{
    cell::{Cell, Ref, RefCell},
    collections::HashMap,
    rc::{Rc, Weak},
    time::{Duration, Instant},
};

use slint::{Image, Model, ModelNotify, ModelRc, ModelTracker, VecModel};

use crate::{
    Card, MessageItem, MessageKind, Quote,
    data::{Content, Message, Person},
    images::Images,
    time::{day_of, format_date, format_duration, format_time},
};

const AVATAR_SIZE: f32 = 32.;
const LINK_IMAGE_SIZE: f32 = 72.;
const MEDIA_SIZE: f32 = 320.;
const STICKER_SIZE: f32 = 160.;
const ENTER_TIME: Duration = Duration::from_millis(180);
const SAME_AUTHOR_GAP: f32 = 4.;
const OTHER_AUTHOR_GAP: f32 = 12.;

/// The rows of the open chat. Images are requested when their row is built.
pub struct MessageRows {
    messages: RefCell<Vec<Message>>,
    people: Rc<Vec<Person>>,
    is_group: bool,
    images: Rc<Images>,
    scale: f32,
    /// Last frame and position of the videos that played.
    stopped: RefCell<HashMap<usize, (Image, f64)>>,
    entering: Cell<Option<(usize, Instant)>>,
    notify: ModelNotify,
    this: Weak<Self>,
}

pub fn person_name(people: &[Person], author: u32) -> &str {
    if author == 0 {
        "You"
    } else {
        &people[author as usize - 1].name
    }
}

/// Size within a square of 320, in logical pixels.
fn fit(width: u32, height: u32) -> (f32, f32) {
    let (width, height) = (width as f32, height as f32);
    let scale = MEDIA_SIZE / width.max(height);

    (width * scale, height * scale)
}

impl MessageRows {
    pub fn new(
        messages: Vec<Message>,
        people: Rc<Vec<Person>>,
        is_group: bool,
        images: Rc<Images>,
        scale: f32,
    ) -> Rc<Self> {
        Rc::new_cyclic(|this| Self {
            messages: messages.into(),
            people,
            is_group,
            images,
            scale,
            stopped: RefCell::default(),
            entering: Cell::new(None),
            notify: ModelNotify::default(),
            this: this.clone(),
        })
    }

    pub fn messages(&self) -> Ref<'_, Vec<Message>> {
        self.messages.borrow()
    }

    /// Adds a message at the end. It enters with an animation when the end is on screen.
    pub fn push(&self, message: Message, is_at_end: bool) {
        let row = self.row_count();
        self.entering.set(is_at_end.then(|| (row, Instant::now())));
        self.messages.borrow_mut().push(message);
        self.notify.row_added(row, 1);
    }

    /// Size in pixels at which the list shows a photo or video.
    pub fn media_pixels(&self, width: u32, height: u32) -> (u32, u32) {
        let (width, height) = fit(width, height);

        ((width * self.scale) as u32, (height * self.scale) as u32)
    }

    /// Where the video of this row goes on.
    pub fn video_position(&self, row: usize) -> f64 {
        self.stopped
            .borrow()
            .get(&row)
            .map_or(0., |(_, position)| *position)
    }

    pub fn keep_frame(&self, row: usize, frame: Image, position: f64) {
        self.stopped.borrow_mut().insert(row, (frame, position));
        self.notify.row_changed(row);
    }

    fn image(&self, row: usize, file: &str, (width, height): (f32, f32)) -> Image {
        let this = self.this.clone();
        let size = ((width * self.scale) as u32, (height * self.scale) as u32);

        self.images.get(file, size, move || {
            if let Some(this) = this.upgrade() {
                this.notify.row_changed(row);
            }
        })
    }
}

impl Model for MessageRows {
    type Data = MessageItem;

    fn row_count(&self) -> usize {
        self.messages.borrow().len()
    }

    fn row_data(&self, row: usize) -> Option<MessageItem> {
        let messages = self.messages.borrow();
        let message = messages.get(row)?;
        let previous = row.checked_sub(1).map(|row| &messages[row]);
        let starts_day = previous.is_none_or(|other| day_of(other.time) != day_of(message.time));
        let starts_run = starts_day || previous.is_some_and(|other| other.author != message.author);
        let is_own = message.author == 0;
        let has_avatar = self.is_group && starts_run && !is_own;
        let mut item = MessageItem {
            own: is_own,
            indented: self.is_group && !is_own,
            gap: match (starts_day, starts_run) {
                (true, _) => 0.,
                (_, true) => OTHER_AUTHOR_GAP,
                _ => SAME_AUTHOR_GAP,
            },
            time: format_time(message.time).into(),
            text: message.text().into(),
            has_avatar,
            entering: self
                .entering
                .get()
                .is_some_and(|(entering, since)| entering == row && since.elapsed() < ENTER_TIME),
            ..Default::default()
        };

        if starts_day {
            item.day = format_date(message.time).into();
        }

        if has_avatar {
            let person = &self.people[message.author as usize - 1];
            item.avatar = self.image(row, &person.avatar, (AVATAR_SIZE, AVATAR_SIZE));

            if message.has_bubble() {
                item.name = person.name.as_str().into();
            }
        }

        match &message.content {
            Content::Text { .. } => item.kind = MessageKind::Text,
            Content::Emoji { .. } => item.kind = MessageKind::Emoji,
            Content::Reply { reply_to, .. } => {
                let original_row = *reply_to as usize - 1;
                item.kind = MessageKind::Reply;

                // the stream can answer a message that came before the app was connected
                if let Some(original) = messages.get(original_row) {
                    item.quote = Quote {
                        row: original_row as i32,
                        name: person_name(&self.people, original.author).into(),
                        text: original.summary().into(),
                    };
                }
            }
            Content::Link { link, .. } => {
                item.kind = MessageKind::Link;
                item.card = Card {
                    url: link.url.as_str().into(),
                    site: link.site.as_str().into(),
                    title: link.title.as_str().into(),
                    description: link.description.as_str().into(),
                    image: self.image(row, &link.image, (LINK_IMAGE_SIZE, LINK_IMAGE_SIZE)),
                };
            }
            Content::Photo { photo } => {
                let size = fit(photo.width, photo.height);
                item.kind = MessageKind::Photo;
                (item.media_width, item.media_height) = size;
                item.media = self.image(row, &photo.file, size);
            }
            Content::Video { video } => {
                let size = fit(video.width, video.height);
                item.kind = MessageKind::Video;
                (item.media_width, item.media_height) = size;
                item.media = match self.stopped.borrow().get(&row) {
                    Some((frame, _)) => frame.clone(),
                    None => self.image(row, &video.poster, size),
                };
                item.duration = format_duration(video.seconds).into();
            }
            Content::Voice { voice } => {
                item.kind = MessageKind::Voice;
                item.seconds = voice.seconds as f32;
                item.duration = format_duration(voice.seconds).into();
                item.wave = ModelRc::new(VecModel::from_iter(
                    voice.wave.iter().map(|level| f32::from(*level)),
                ));
            }
            Content::Sticker { sticker } => {
                item.kind = MessageKind::Sticker;
                item.media = self.image(row, &sticker.file, (STICKER_SIZE, STICKER_SIZE));
            }
        }

        Some(item)
    }

    fn model_tracker(&self) -> &dyn ModelTracker {
        &self.notify
    }
}
