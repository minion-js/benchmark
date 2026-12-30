use std::{collections::HashSet, ops::Range};

use gpui::{
    Context, EventEmitter, InteractiveElement, IntoElement, ParentElement, Render, SharedString,
    StatefulInteractiveElement, Styled, UniformListScrollHandle, Window, div, point, px,
    uniform_list,
};

use crate::{
    data::Chat,
    images::remote_image,
    theme::Palette,
    time::format_time,
    ui::{TextStyles, badge, header, icon_button, wheel_area, wheel_distance},
};

const ROW_HEIGHT: f32 = 72.;

pub enum ChatListEvent {
    Open(u32),
    ToggleSettings,
}

pub struct ChatList {
    chats: Vec<Chat>,
    read: HashSet<u32>,
    selected: Option<u32>,
    scroll: UniformListScrollHandle,
}

impl EventEmitter<ChatListEvent> for ChatList {}

impl ChatList {
    pub fn new(chats: Vec<Chat>) -> Self {
        Self {
            chats,
            read: HashSet::new(),
            selected: None,
            scroll: UniformListScrollHandle::new(),
        }
    }

    pub fn select(&mut self, id: u32) -> Chat {
        self.selected = Some(id);
        self.read.insert(id);

        self.chats
            .iter()
            .find(|chat| chat.id == id)
            .unwrap()
            .clone()
    }

    fn render_rows(
        &mut self,
        range: Range<usize>,
        _: &mut Window,
        cx: &mut Context<Self>,
    ) -> Vec<impl IntoElement + use<>> {
        let palette = Palette::of(cx);

        range
            .map(|index| self.render_row(&self.chats[index], &palette, cx))
            .collect()
    }

    fn render_row(
        &self,
        chat: &Chat,
        palette: &Palette,
        cx: &Context<Self>,
    ) -> impl IntoElement + use<> {
        let id = chat.id;
        let is_selected = self.selected == Some(id);
        let is_unread = chat.unread > 0 && !self.read.contains(&id);
        let hover = if is_selected {
            palette.selected
        } else {
            palette.hover
        };
        let first_line = div()
            .flex()
            .items_center()
            .gap(px(8.))
            .h(px(20.))
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .truncate()
                    .name_text()
                    .child(chat.title.clone()),
            )
            .child(
                div()
                    .flex_none()
                    .small_text()
                    .text_color(palette.muted)
                    .child(format_time(chat.time)),
            );
        let second_line = div()
            .flex()
            .items_center()
            .gap(px(8.))
            .h(px(20.))
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .truncate()
                    .text_color(palette.muted)
                    .child(chat.preview.clone()),
            )
            .children(is_unread.then(|| badge(chat.unread, palette)));
        let mut row = div()
            .id(("chat", id as usize))
            .relative()
            .w_full()
            .h(px(ROW_HEIGHT))
            .px(px(12.))
            .flex()
            .items_center()
            .gap(px(12.))
            .hover(move |style| style.bg(hover))
            .on_click(cx.listener(move |_, _, _, cx| cx.emit(ChatListEvent::Open(id))));

        if is_selected {
            row = row.bg(palette.selected);
        }

        row.child(remote_image(&chat.avatar, 24.).flex_none().size(px(48.)))
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .child(first_line)
                    .child(second_line),
            )
            .child(
                div()
                    .absolute()
                    .left(px(72.))
                    .right_0()
                    .bottom_0()
                    .h(px(1.))
                    .bg(palette.line),
            )
    }
}

impl Render for ChatList {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let palette = Palette::of(cx);
        let view = cx.entity().entity_id();
        let scroll = self.scroll.clone();

        div()
            .size_full()
            .flex()
            .flex_col()
            .bg(palette.background)
            .child(
                header(&palette)
                    .pl(px(12.))
                    .child(div().flex_1().title_text().child("Chats"))
                    .child(icon_button("settings", "settings", palette.muted).on_click(
                        cx.listener(|_, _, _, cx| cx.emit(ChatListEvent::ToggleSettings)),
                    )),
            )
            .child(
                div()
                    .relative()
                    .flex_1()
                    .min_h_0()
                    .child(
                        uniform_list(
                            SharedString::from("chats"),
                            self.chats.len(),
                            cx.processor(Self::render_rows),
                        )
                        .track_scroll(&self.scroll)
                        .size_full(),
                    )
                    .child(wheel_area(move |event, _, cx| {
                        let handle = &scroll.0.borrow().base_handle;
                        let top = handle.offset().y - wheel_distance(event);
                        handle.set_offset(point(px(0.), top.clamp(-handle.max_offset().y, px(0.))));
                        cx.notify(view);
                    })),
            )
    }
}
