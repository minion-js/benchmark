#![windows_subsystem = "windows"]

mod app;
mod chat_list;
mod composer;
mod conversation;
mod data;
mod fullscreen_video;
mod grouping;
mod icons;
mod images;
mod message_list;
mod message_menu;
mod message_row;
mod photo_viewer;
mod search;
mod search_results;
mod settings;
mod stream;
mod theme;
mod time;
mod ui;
mod video_player;
mod video_playlist;
mod voice_player;

use gpui::{
    App, AppContext, Bounds, TaskExt, TitlebarOptions, WindowBounds, WindowOptions, point, px, size,
};
use gpui_component::Root;

use crate::{app::ChatApp, icons::Icons, theme::ThemeChoice};

fn read_position() -> Option<(f32, f32)> {
    let read = |name| std::env::var(name).ok()?.parse().ok();

    Some((read("BENCH_X")?, read("BENCH_Y")?))
}

fn open_window(cx: &mut App) {
    let position = read_position();
    let client = size(px(1200.), px(800.));
    let bounds = match position {
        Some((x, y)) => Bounds::new(point(px(x), px(y)), client),
        None => Bounds::centered(None, client, cx),
    };
    let display_id = cx
        .displays()
        .iter()
        .find(|display| display.bounds().contains(&bounds.origin))
        .map(|display| display.id());
    let options = WindowOptions {
        window_bounds: Some(WindowBounds::Windowed(bounds)),
        window_min_size: Some(size(px(720.), px(480.))),
        titlebar: Some(TitlebarOptions {
            title: Some("Chat".into()),
            ..Default::default()
        }),
        // a given position is a test run, which must not take the focus
        focus: position.is_none(),
        display_id,
        inactive_frame_interval: None,
        ..Default::default()
    };

    cx.open_window(options, |window, cx| {
        theme::apply_theme(ThemeChoice::Light, window, cx);
        let app = cx.new(|cx| ChatApp::new(window, cx));

        cx.new(|cx| Root::new(app, window, cx))
    })
    .detach_and_log_err(cx);
}

fn main() {
    gpui_platform::application()
        .with_assets(Icons)
        .run(|cx: &mut App| {
            gpui_component::init(cx);
            images::init(cx);
            cx.on_window_closed(|cx, _| cx.quit()).detach();
            open_window(cx);
        });
}
