use std::{
    cell::{Cell, RefCell},
    rc::Rc,
};

use slint::{ComponentHandle, Global, ModelRc, VecModel};

use crate::{
    App, Media, OpenChat, Place, ResultItem, ResultPart,
    chats::ChatRows,
    data::{self, Content, Message, Person, STREAM_CHAT},
    images::{Images, MEDIA_URL},
    messages::{MessageRows, person_name},
    overlays::{Videos, Viewer},
    search,
    sound::{VoicePlayer, load_voice},
    stream::StreamEvent,
    time::format_date,
};

const HEADER_AVATAR_SIZE: f32 = 32.;
const SENT_AFTER_SECONDS: i64 = 60;

/// Everything that belongs to the open conversation and goes with it.
struct Conversation {
    id: u32,
    rows: Rc<MessageRows>,
    videos: Rc<Videos>,
    viewer: RefCell<Option<Rc<Viewer>>>,
    voice: RefCell<Option<Voice>>,
}

struct Voice {
    row: usize,
    /// Missing until the file has arrived.
    player: Option<VoicePlayer>,
    is_paused: bool,
}

pub struct Chat {
    app: slint::Weak<App>,
    runtime: tokio::runtime::Handle,
    people: Rc<Vec<Person>>,
    images: Rc<Images>,
    chats: Rc<ChatRows>,
    open: RefCell<Option<Rc<Conversation>>>,
    /// Counts the voice messages, so that a late file or end does not touch the next one.
    voice_number: Cell<u32>,
}

impl Chat {
    pub fn new(app: &App, runtime: tokio::runtime::Handle) -> Rc<Self> {
        let images = Images::new(runtime.clone());
        let scale = app.window().scale_factor();
        let chat = Rc::new(Self {
            app: app.as_weak(),
            runtime,
            people: Rc::new(data::load_people()),
            chats: ChatRows::new(data::load_chats(), images.clone(), scale),
            images,
            open: RefCell::default(),
            voice_number: Cell::new(0),
        });
        app.set_chats(ModelRc::from(chat.chats.clone()));

        chat
    }

    /// Closes the conversation with its players, while their threads are still there to end.
    pub fn close(&self) {
        self.stop_voice();
        self.open.take();
    }

    fn conversation(&self) -> Rc<Conversation> {
        self.open.borrow().clone().unwrap()
    }

    pub fn videos(&self) -> Rc<Videos> {
        self.conversation().videos.clone()
    }

    pub fn viewer(&self) -> Rc<Viewer> {
        self.conversation().viewer.borrow().clone().unwrap()
    }

    pub fn open(self: &Rc<Self>, id: u32) {
        if self
            .open
            .borrow()
            .as_ref()
            .is_some_and(|open| open.id == id)
        {
            return;
        }

        self.stop_voice();

        let app = self.app.unwrap();
        let chat = self.chats.open(id);
        let scale = app.window().scale_factor();
        let rows = MessageRows::new(
            data::load_messages(id),
            self.people.clone(),
            chat.is_group,
            self.images.clone(),
            scale,
        );
        // the player of the old conversation stops with it
        *self.open.borrow_mut() = Some(Rc::new(Conversation {
            id,
            videos: Videos::new(self.app.clone(), rows.clone()),
            rows: rows.clone(),
            viewer: RefCell::default(),
            voice: RefCell::default(),
        }));
        Media::get(&app).set_video_row(-1);
        Media::get(&app).set_opened_row(-1);
        app.set_typing("".into());
        app.set_new_count(0);
        app.set_messages(ModelRc::from(rows));
        app.set_open_chat(OpenChat {
            id: id as i32,
            title: chat.title.as_str().into(),
            ..Default::default()
        });
        self.show_header_avatar(id, chat.avatar, scale);
        app.set_conversations(ModelRc::new(VecModel::from(vec![id as i32])));
    }

    fn show_header_avatar(self: &Rc<Self>, id: u32, file: String, scale: f32) {
        let app = self.app.unwrap();
        let mut open = app.get_open_chat();

        if open.id != id as i32 {
            return;
        }

        let size = (HEADER_AVATAR_SIZE * scale) as u32;
        let this = self.clone();
        let again = file.clone();
        open.avatar = self.images.get(&file, (size, size), move || {
            this.show_header_avatar(id, again, scale);
        });
        app.set_open_chat(open);
    }

    pub fn send(&self, text: &str) {
        if text.trim().is_empty() {
            return;
        }

        let app = self.app.unwrap();
        let rows = &self.conversation().rows;
        let (id, time) = {
            let messages = rows.messages();
            let last = messages.last().unwrap();
            (last.id + 1, last.time + SENT_AFTER_SECONDS)
        };
        let content = Content::Text { text: text.into() };
        rows.push(
            Message {
                id,
                author: 0,
                time,
                content,
            },
            app.get_near_end(),
        );
        self.show_end();
    }

    fn show_end(&self) {
        let app = self.app.unwrap();
        app.set_end_request(app.get_end_request() + 1);
    }

    pub fn receive(&self, event: StreamEvent) {
        let Some(open) = self
            .open
            .borrow()
            .clone()
            .filter(|open| open.id == STREAM_CHAT)
        else {
            return;
        };
        let app = self.app.unwrap();

        match event {
            StreamEvent::Typing { author } => {
                app.set_typing(author.map_or("", |id| person_name(&self.people, id)).into());
            }
            StreamEvent::Message { message } => {
                let is_at_end = app.get_near_end();
                open.rows.push(message, is_at_end);

                if is_at_end {
                    self.show_end();
                } else {
                    app.set_new_count(app.get_new_count() + 1);
                }
            }
        }
    }

    pub fn search(&self, query: &str) {
        let app = self.app.unwrap();
        let rows = self.conversation().rows.clone();
        let found = search::filter(&rows.messages(), query);
        app.set_result_count(found.len() as i32);
        app.set_results(ModelRc::new(Results {
            rows,
            found,
            query: query.into(),
            people: self.people.clone(),
        }));
    }

    pub fn copy(&self, row: usize) {
        let text = self.conversation().rows.messages()[row].text().to_string();

        if !text.is_empty()
            && let Ok(mut clipboard) = arboard::Clipboard::new()
        {
            let _ = clipboard.set_text(text);
        }
    }

    pub fn open_photo(&self, row: usize, source: Place) {
        let open = self.conversation();
        let viewer = Viewer::open(
            self.app.clone(),
            self.images.clone(),
            &open.rows,
            row,
            source,
        );
        *open.viewer.borrow_mut() = Some(viewer);
    }

    /// Asks the row of the current photo for its place. The viewer is closing.
    pub fn leave_photo(&self) {
        let viewer = self.conversation().viewer.take().unwrap();
        let app = self.app.unwrap();
        let media = Media::get(&app);
        media.set_photo_place(Place::default());
        media.set_wanted_photo(-1);
        media.set_wanted_photo(viewer.row() as i32);
        viewer.forget();
    }

    pub fn toggle_voice(self: &Rc<Self>, row: usize) {
        let app = self.app.unwrap();
        let open = self.conversation();

        if let Some(voice) = open
            .voice
            .borrow_mut()
            .as_mut()
            .filter(|voice| voice.row == row)
        {
            voice.is_paused = !voice.is_paused;

            if let Some(player) = &voice.player {
                let position = player.position().as_secs_f32();
                player.set_paused(voice.is_paused);

                if voice.is_paused {
                    Media::get(&app).invoke_hold_voice(position);
                } else {
                    Media::get(&app).invoke_run_voice(position);
                }
            }

            return;
        }

        self.stop_voice();

        let Content::Voice { voice } = &open.rows.messages()[row].content else {
            return;
        };
        let url = format!("{MEDIA_URL}/{}", voice.file);
        let file = self.runtime.spawn_blocking(move || load_voice(&url));
        let number = self.voice_number.get();
        let this = self.clone();
        *open.voice.borrow_mut() = Some(Voice {
            row,
            player: None,
            is_paused: false,
        });
        Media::get(&app).set_voice_row(row as i32);

        slint::spawn_local(async move {
            if let Ok(samples) = file.await.unwrap() {
                this.start_voice(number, samples);
            }
        })
        .unwrap();
    }

    fn start_voice(&self, number: u32, samples: Vec<f32>) {
        if self.voice_number.get() != number {
            return;
        }

        let app = self.app.unwrap();
        let handle = self.app.clone();
        let player = VoicePlayer::start(samples, move || {
            let _ = handle.upgrade_in_event_loop(move |app| app.invoke_voice_ended(number as i32));
        });
        let open = self.conversation();
        let mut voice = open.voice.borrow_mut();
        let voice = voice.as_mut().unwrap();
        player.set_paused(voice.is_paused);

        if !voice.is_paused {
            Media::get(&app).invoke_run_voice(0.);
        }

        voice.player = Some(player);
    }

    pub fn end_voice(&self, number: u32) {
        if self.voice_number.get() == number {
            self.stop_voice();
        }
    }

    fn stop_voice(&self) {
        self.voice_number.set(self.voice_number.get() + 1);

        if let Some(open) = self.open.borrow().as_ref() {
            open.voice.take();
        }

        let app = self.app.unwrap();
        Media::get(&app).set_voice_row(-1);
        Media::get(&app).invoke_hold_voice(0.);
    }
}

/// The search results. The text of a row is only split when the row is built.
struct Results {
    rows: Rc<MessageRows>,
    found: Vec<usize>,
    query: String,
    people: Rc<Vec<Person>>,
}

impl slint::Model for Results {
    type Data = ResultItem;

    fn row_count(&self) -> usize {
        self.found.len()
    }

    fn row_data(&self, row: usize) -> Option<ResultItem> {
        let message_row = *self.found.get(row)?;
        let message = &self.rows.messages()[message_row];
        let parts = search::highlight(message.text(), &self.query)
            .into_iter()
            .map(|part| ResultPart {
                text: part.text.into(),
                is_match: part.is_match,
            });

        Some(ResultItem {
            row: message_row as i32,
            name: person_name(&self.people, message.author).into(),
            date: format_date(message.time).into(),
            parts: ModelRc::new(VecModel::from_iter(parts)),
        })
    }

    fn model_tracker(&self) -> &dyn slint::ModelTracker {
        &()
    }
}
