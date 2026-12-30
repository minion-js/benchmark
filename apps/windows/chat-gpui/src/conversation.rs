use std::time::{Duration, Instant};

use gpui::{
    AnyView, App, AppContext, Context, Entity, InteractiveElement, IntoElement, ParentElement,
    Render, SharedString, StatefulInteractiveElement, Styled, Subscription, Window, canvas, div,
    fill, point, prelude::FluentBuilder, px, size,
};
use gpui_component::{
    Sizable, Size,
    input::{Input, InputEvent, InputState},
};

use crate::{
    composer::{Composer, Send},
    data::{Chat, Content, Message, StreamEvent, load_messages, name_of},
    images::remote_image,
    message_list::MessageList,
    search_results::{OpenResult, SearchResults},
    theme::Palette,
    ui::{TextStyles, header, icon_button},
};

const SENT_AFTER_SECONDS: i64 = 60;
const DOT_TIME: Duration = Duration::from_millis(1200);
const DOT_DELAY: Duration = Duration::from_millis(150);
const DOT_RISE: f32 = 4.;

struct Search {
    field: Entity<InputState>,
    results: Entity<SearchResults>,
    _events: [Subscription; 2],
}

pub struct Conversation {
    pub chat: Chat,
    list: Entity<MessageList>,
    composer: Entity<Composer>,
    typing: Option<(usize, Instant)>,
    search: Option<Search>,
    is_covered: bool,
    _events: [Subscription; 2],
}

impl Conversation {
    pub fn new(chat: Chat, window: &mut Window, cx: &mut Context<Self>) -> Self {
        let messages = load_messages(chat.id);
        let list = cx.new(|cx| MessageList::new(messages, chat.is_group, window, cx));
        let composer = cx.new(|cx| Composer::new(window, cx));
        let sent = cx.subscribe(&composer, |this, _, Send(text), cx| this.send(text, cx));
        let changes = cx.observe(&list, |_, _, cx| cx.notify());

        Self {
            chat,
            list,
            composer,
            typing: None,
            search: None,
            is_covered: false,
            _events: [sent, changes],
        }
    }

    pub fn overlay(&self, cx: &App) -> Option<AnyView> {
        self.list.read(cx).overlay()
    }

    pub fn set_covered(&mut self, is_covered: bool, cx: &mut Context<Self>) {
        self.is_covered = is_covered;
        self.update_covered(cx);
    }

    // settings and search results hide the videos
    fn update_covered(&self, cx: &mut Context<Self>) {
        let is_covered = self.is_covered || self.search.is_some();
        self.list.update(cx, |list, cx| {
            list.videos
                .update(cx, |videos, cx| videos.set_covered(is_covered, cx));
        });
        cx.notify();
    }

    pub fn receive(&mut self, event: StreamEvent, cx: &mut Context<Self>) {
        match event {
            StreamEvent::Message { message } => {
                self.list
                    .update(cx, |list, cx| list.append(message, false, cx));
            }
            StreamEvent::Typing { author } => {
                self.typing = author.map(|author| (author, Instant::now()));
            }
        }

        cx.notify();
    }

    fn send(&mut self, text: &SharedString, cx: &mut Context<Self>) {
        self.list.update(cx, |list, cx| {
            let last = list.messages.last().unwrap();
            let message = Message {
                id: last.id + 1,
                author: 0,
                time: last.time + SENT_AFTER_SECONDS,
                content: Content::Text { text: text.clone() },
            };
            list.append(message, true, cx);
        });
    }

    fn open_search(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let field = cx.new(|cx| InputState::new(window, cx).placeholder("Search"));
        let results = cx.new(|_| SearchResults::new());
        let changes = cx.subscribe(&field, |this, field, event, cx| {
            if !matches!(event, InputEvent::Change) {
                return;
            }

            let query = field.read(cx).value();
            let results = &this.search.as_ref().unwrap().results;
            let messages = &this.list.read(cx).messages.clone();
            results.update(cx, |results, cx| results.search(messages, query, cx));
            cx.notify();
        });
        let opened = cx.subscribe(&results, |this, _, OpenResult(index), cx| {
            this.close_search(cx);
            this.list
                .update(cx, |list, cx| list.show_message(*index, cx));
        });
        field.update(cx, |field, cx| field.focus(window, cx));
        self.search = Some(Search {
            field,
            results,
            _events: [changes, opened],
        });
        self.update_covered(cx);
    }

    fn close_search(&mut self, cx: &mut Context<Self>) {
        self.search = None;
        self.update_covered(cx);
    }

    fn render_search_header(
        &self,
        search: &Search,
        palette: &Palette,
        cx: &Context<Self>,
    ) -> impl IntoElement + use<> {
        header(palette)
            .capture_key_down(cx.listener(|this, event: &gpui::KeyDownEvent, _, cx| {
                if event.keystroke.key == "escape" {
                    this.close_search(cx);
                }
            }))
            .child(
                div().flex_1().min_w_0().child(
                    Input::new(&search.field)
                        .appearance(false)
                        .with_size(Size::Large)
                        .px(px(0.))
                        .text_size(px(14.)),
                ),
            )
            .children(search.results.read(cx).count_label().map(|label| {
                div()
                    .flex_none()
                    .small_text()
                    .text_color(palette.muted)
                    .child(label)
            }))
            .child(
                icon_button("close-search", "x", palette.muted)
                    .on_click(cx.listener(|this, _, _, cx| this.close_search(cx))),
            )
    }

    fn render_header(&self, palette: &Palette, cx: &Context<Self>) -> impl IntoElement + use<> {
        header(palette)
            .child(
                remote_image(&self.chat.avatar, 16.)
                    .flex_none()
                    .size(px(32.)),
            )
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .truncate()
                    .title_text()
                    .child(self.chat.title.clone()),
            )
            .child(
                icon_button("search", "search", palette.muted)
                    .on_click(cx.listener(|this, _, window, cx| this.open_search(window, cx))),
            )
    }
}

fn typing_dots(started: Instant, palette: &Palette) -> impl IntoElement {
    let color = palette.muted;

    canvas(
        |_, _, _| (),
        move |bounds, _, window, _| {
            for dot in 0..3 {
                let elapsed = started.elapsed().saturating_sub(DOT_DELAY * dot);
                let phase = elapsed.as_secs_f32() / DOT_TIME.as_secs_f32() % 1.;
                // half a cosine is the ease-in-out of each way
                let rise = (1. - (phase * std::f32::consts::TAU).cos()) / 2. * DOT_RISE;
                let origin = bounds.origin + point(px(7. * dot as f32), px(DOT_RISE - rise));
                let dot = gpui::Bounds::new(origin, size(px(4.), px(4.)));
                window.paint_quad(fill(dot, color).corner_radii(px(2.)));
            }

            window.request_animation_frame();
        },
    )
    .w(px(18.))
    .h(px(8.))
    .mb(px(4.))
}

impl Render for Conversation {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let palette = Palette::of(cx);
        let header = match &self.search {
            Some(search) => self
                .render_search_header(search, &palette, cx)
                .into_any_element(),
            None => self.render_header(&palette, cx).into_any_element(),
        };
        let results = self.search.as_ref().map(|search| {
            div()
                .absolute()
                .inset_0()
                .occlude()
                .child(search.results.clone())
        });
        let typing = self.typing.map(|(author, started)| {
            div()
                .flex_none()
                .flex()
                .items_center()
                .gap(px(6.))
                .h(px(24.))
                .px(px(16.))
                .bg(palette.background)
                .small_text()
                .text_color(palette.muted)
                .child(format!("{} is typing", name_of(author)))
                .child(typing_dots(started, &palette))
        });

        div()
            .size_full()
            .flex()
            .flex_col()
            .child(header)
            .child(
                div()
                    .relative()
                    .flex_1()
                    .min_h_0()
                    .child(self.list.clone())
                    .when_some(results, |area, results| area.child(results)),
            )
            .children(typing)
            .child(self.composer.clone())
    }
}
