use gpui::{
    AppContext, Context, Entity, EventEmitter, IntoElement, ParentElement, Render, SharedString,
    StatefulInteractiveElement, Styled, Subscription, Window, div, px,
};
use gpui_component::{
    Sizable, Size,
    input::{InputEvent, Textarea, TextareaState},
};

use crate::{theme::Palette, ui::icon_button};

const MAX_LINES: usize = 5;

pub struct Send(pub SharedString);

pub struct Composer {
    field: Entity<TextareaState>,
    _events: Subscription,
}

impl EventEmitter<Send> for Composer {}

impl Composer {
    pub fn new(window: &mut Window, cx: &mut Context<Self>) -> Self {
        let field = cx.new(|cx| {
            TextareaState::new(window, cx)
                .auto_grow(1, MAX_LINES)
                .submit_on_enter(true)
                .placeholder("Write a message")
        });
        let events = cx.subscribe_in(&field, window, |this, _, event, window, cx| {
            if matches!(event, InputEvent::PressEnter { shift: false, .. }) {
                this.send(window, cx);
            }
        });

        Self {
            field,
            _events: events,
        }
    }

    fn send(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let text = self.field.read(cx).value();

        if text.trim().is_empty() {
            return;
        }

        self.field
            .update(cx, |field, cx| field.set_value("", window, cx));
        cx.emit(Send(text));
    }
}

impl Render for Composer {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let palette = Palette::of(cx);

        div()
            .flex_none()
            .flex()
            .items_end()
            .py(px(8.))
            .pl(px(12.))
            .pr(px(8.))
            .bg(palette.background)
            .child(
                // the field has a padding of 12 itself
                div()
                    .flex_1()
                    .min_w_0()
                    .px(px(4.))
                    .rounded(px(20.))
                    .bg(palette.canvas)
                    .child(
                        Textarea::new(&self.field)
                            .appearance(false)
                            .with_size(Size::Large)
                            .text_size(px(14.))
                            .line_height(px(20.)),
                    ),
            )
            .child(
                icon_button("send", "send-horizontal", palette.muted)
                    .on_click(cx.listener(|this, _, window, cx| this.send(window, cx))),
            )
    }
}
