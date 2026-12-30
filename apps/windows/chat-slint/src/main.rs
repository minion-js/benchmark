#![windows_subsystem = "windows"]

mod chat;
mod chats;
mod data;
#[cfg(feature = "driver")]
mod driver;
mod images;
mod messages;
mod overlays;
mod search;
mod sound;
mod stream;
mod time;
mod video;
mod window;

use std::rc::Rc;

use slint::{ComponentHandle, Global};

use crate::chat::Chat;

slint::include_modules!();

fn connect(app: &App, chat: &Rc<Chat>) {
    // every callback gets its own handle of the chat
    macro_rules! on {
        ($target:expr, $event:ident, |$chat:ident $(, $argument:ident)*| $body:expr) => {
            $target.$event({
                let $chat = chat.clone();
                move |$($argument),*| $body
            })
        };
    }

    let media = Media::get(app);

    on!(app, on_open, |chat, id| chat.open(id as u32));
    on!(app, on_send, |chat, text| chat.send(&text));
    on!(app, on_search, |chat, query| chat.search(&query));
    on!(app, on_copy, |chat, row| chat.copy(row as usize));

    on!(app, on_play_video, |chat, row| chat
        .videos()
        .play(usize::try_from(row).ok()));
    on!(app, on_video_frame, |chat, number, frame, position| {
        chat.videos().show_frame(number, frame, position)
    });
    on!(app, on_video_toggle, |chat| chat.videos().toggle_pause());
    on!(app, on_video_skip, |chat, seconds| chat
        .videos()
        .skip(seconds.into()));
    on!(app, on_video_seek, |chat, position| chat
        .videos()
        .seek(position.into()));
    on!(app, on_video_set_volume, |chat, volume| chat
        .videos()
        .set_volume(volume));
    on!(app, on_video_toggle_mute, |chat| chat
        .videos()
        .toggle_mute());
    on!(app, on_video_leaving, |chat| chat.videos().mute());
    on!(app, on_video_closed, |chat| chat.videos().close());
    on!(media, on_open_video, |chat, row, place| chat
        .videos()
        .open(row as usize, place));

    on!(media, on_open_photo, |chat, row, place| chat
        .open_photo(row as usize, place));
    on!(app, on_photo_show, |chat, index| chat
        .viewer()
        .show(index as usize));
    on!(app, on_photo_zoomed, |chat| chat.viewer().enlarge());
    on!(app, on_photo_leaving, |chat| chat.leave_photo());

    on!(media, on_toggle_voice, |chat, row| chat
        .toggle_voice(row as usize));
    on!(app, on_voice_ended, |chat, number| chat
        .end_voice(number as u32));

    let handle = app.as_weak();
    media.on_open_menu(move |row, x, y| handle.unwrap().invoke_show_menu(row, x, y));
}

fn main() {
    window::select_backend();

    let runtime = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
        .unwrap();
    let app = App::new().unwrap();
    let chat = Chat::new(&app, runtime.handle().clone());
    let (events, mut received) = tokio::sync::mpsc::unbounded_channel();

    connect(&app, &chat);
    runtime.spawn(stream::read_stream(move |event| {
        let _ = events.send(event);
    }));
    slint::spawn_local({
        let chat = chat.clone();
        async move {
            while let Some(event) = received.recv().await {
                chat.receive(event);
            }
        }
    })
    .unwrap();

    #[cfg(feature = "driver")]
    driver::start(app.as_weak());
    app.run().unwrap();
    chat.close();
}
