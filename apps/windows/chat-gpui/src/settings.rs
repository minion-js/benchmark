use std::time::Duration;

use gpui::{
    Animation, AnimationExt, Context, EventEmitter, InteractiveElement, IntoElement, ParentElement,
    Render, StatefulInteractiveElement, Styled, Window, div, px,
};

use crate::{
    theme::{Palette, ThemeChoice},
    ui::{TextStyles, curve, header, icon_button},
};

pub const SETTINGS_TIME: u64 = 200;

const OFFSET: f32 = 24.;

pub enum SettingsEvent {
    Close,
    Choose(ThemeChoice),
}

pub struct Settings {
    theme: ThemeChoice,
    is_closing: bool,
}

impl EventEmitter<SettingsEvent> for Settings {}

impl Settings {
    pub fn new(theme: ThemeChoice) -> Self {
        Self {
            theme,
            is_closing: false,
        }
    }

    pub fn close(&mut self, cx: &mut Context<Self>) {
        self.is_closing = true;
        cx.notify();
    }

    fn render_choice(
        &self,
        theme: ThemeChoice,
        palette: &Palette,
        cx: &Context<Self>,
    ) -> impl IntoElement + use<> {
        let is_chosen = self.theme == theme;
        let mut circle = div()
            .flex_none()
            .size(px(20.))
            .flex()
            .items_center()
            .justify_center()
            .rounded_full()
            .border_2()
            .border_color(if is_chosen {
                palette.accent
            } else {
                palette.muted
            });

        if is_chosen {
            circle = circle.child(div().size(px(10.)).rounded_full().bg(palette.accent));
        }

        div()
            .id(theme.label())
            .flex()
            .items_center()
            .gap(px(12.))
            .h(px(56.))
            .px(px(16.))
            .child(circle)
            .child(theme.label())
            .on_click(cx.listener(move |this, _, _, cx| {
                this.theme = theme;
                cx.emit(SettingsEvent::Choose(theme));
                cx.notify();
            }))
    }
}

impl Render for Settings {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let palette = Palette::of(cx);
        let is_closing = self.is_closing;

        div()
            .relative()
            .size_full()
            .bg(palette.background)
            .child(
                header(&palette)
                    .pl(px(8.))
                    .child(
                        icon_button("back", "arrow-left", palette.muted)
                            .on_click(cx.listener(|_, _, _, cx| cx.emit(SettingsEvent::Close))),
                    )
                    .child(div().title_text().child("Settings")),
            )
            .children(ThemeChoice::ALL.map(|theme| self.render_choice(theme, &palette, cx)))
            .with_animation(
                if is_closing { "close" } else { "open" },
                Animation::new(Duration::from_millis(SETTINGS_TIME)),
                move |view, progress| {
                    let shown = if is_closing {
                        curve(1. - progress)
                    } else {
                        curve(progress)
                    };

                    view.left(px(OFFSET * (1. - shown))).opacity(shown)
                },
            )
    }
}
