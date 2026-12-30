use std::time::Duration;

use futures::StreamExt;
use gpui::{
    AppContext, Context, Entity, InteractiveElement, IntoElement, ParentElement, Render,
    StyleRefinement, Styled, Subscription, Task, Window, div, px,
};

use crate::{
    chat_list::{ChatList, ChatListEvent},
    conversation::Conversation,
    data::load_chats,
    settings::{SETTINGS_TIME, Settings, SettingsEvent},
    stream,
    theme::{Palette, ThemeChoice, apply_theme},
    ui::LIST_WIDTH,
};

const STREAM_CHAT: u32 = 1;

struct OpenSettings {
    view: Entity<Settings>,
    closing: Option<Task<()>>,
    _events: Subscription,
}

pub struct ChatApp {
    chats: Entity<ChatList>,
    conversation: Option<(Entity<Conversation>, Subscription)>,
    settings: Option<OpenSettings>,
    theme: ThemeChoice,
    _subscriptions: Vec<Subscription>,
    _stream: Task<()>,
}

impl ChatApp {
    pub fn new(window: &mut Window, cx: &mut Context<Self>) -> Self {
        let chats = cx.new(|_| ChatList::new(load_chats()));
        let events = cx.subscribe_in(&chats, window, |this, _, event, window, cx| match event {
            ChatListEvent::Open(id) => this.open_chat(*id, window, cx),
            ChatListEvent::ToggleSettings => this.toggle_settings(window, cx),
        });
        let appearance = cx.observe_window_appearance(window, |this, window, cx| {
            if this.theme == ThemeChoice::System {
                apply_theme(this.theme, window, cx);
            }
        });
        let mut stream = stream::listen();
        let task = cx.spawn_in(window, async move |this, cx| {
            while let Some(event) = stream.next().await {
                this.update_in(cx, |this, _, cx| {
                    if let Some((conversation, _)) = &this.conversation {
                        conversation.update(cx, |conversation, cx| {
                            if conversation.chat.id == STREAM_CHAT {
                                conversation.receive(event, cx);
                            }
                        });
                    }
                })
                .ok();
            }
        });

        Self {
            chats,
            conversation: None,
            settings: None,
            theme: ThemeChoice::Light,
            _subscriptions: vec![events, appearance],
            _stream: task,
        }
    }

    fn open_chat(&mut self, id: u32, window: &mut Window, cx: &mut Context<Self>) {
        self.close_settings(window, cx);

        if self
            .conversation
            .as_ref()
            .is_some_and(|(conversation, _)| conversation.read(cx).chat.id == id)
        {
            return;
        }

        let chat = self.chats.update(cx, |chats, cx| {
            cx.notify();

            chats.select(id)
        });
        let conversation = cx.new(|cx| Conversation::new(chat, window, cx));
        let observer = cx.observe(&conversation, |_, _, cx| cx.notify());
        self.conversation = Some((conversation, observer));
        cx.notify();
    }

    fn toggle_settings(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        if self
            .settings
            .as_ref()
            .is_some_and(|settings| settings.closing.is_none())
        {
            self.close_settings(window, cx);
            return;
        }

        let view = cx.new(|_| Settings::new(self.theme));
        let events = cx.subscribe_in(&view, window, |this, _, event, window, cx| match event {
            SettingsEvent::Close => this.close_settings(window, cx),
            SettingsEvent::Choose(theme) => {
                this.theme = *theme;
                apply_theme(*theme, window, cx);
            }
        });
        self.settings = Some(OpenSettings {
            view,
            closing: None,
            _events: events,
        });
        self.set_covered(true, cx);
    }

    fn close_settings(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let Some(settings) = &mut self.settings else {
            return;
        };

        if settings.closing.is_some() {
            return;
        }

        settings.view.update(cx, |view, cx| view.close(cx));
        settings.closing = Some(cx.spawn_in(window, async move |this, cx| {
            cx.background_executor()
                .timer(Duration::from_millis(SETTINGS_TIME))
                .await;
            this.update(cx, |this, cx| {
                this.settings = None;
                this.set_covered(false, cx);
            })
            .ok();
        }));
        cx.notify();
    }

    fn set_covered(&mut self, is_covered: bool, cx: &mut Context<Self>) {
        if let Some((conversation, _)) = &self.conversation {
            conversation.update(cx, |conversation, cx| {
                conversation.set_covered(is_covered, cx);
            });
        }

        cx.notify();
    }
}

impl Render for ChatApp {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let palette = Palette::of(cx);
        let root = div()
            .size_full()
            .relative()
            .flex()
            .bg(palette.background)
            .text_color(palette.text)
            .font_family("Segoe UI")
            .text_size(px(14.))
            .line_height(px(20.));
        let conversation = self.conversation.as_ref().map(|(view, _)| view.clone());
        let overlay = conversation
            .as_ref()
            .and_then(|conversation| conversation.read(cx).overlay(cx));

        // photo viewer and full-screen video hide everything else
        if let Some(overlay) = overlay {
            return root.child(overlay);
        }

        let pane = div()
            .flex_1()
            .min_w_0()
            .h_full()
            .relative()
            .overflow_hidden()
            .border_l_1()
            .border_color(palette.line)
            .bg(palette.canvas);
        let pane = match conversation {
            Some(conversation) => pane.child(conversation),
            None => pane
                .flex()
                .items_center()
                .justify_center()
                .text_color(palette.muted)
                .child("Select a chat"),
        };

        root.child(
            gpui::AnyView::from(self.chats.clone()).cached(
                StyleRefinement::default()
                    .flex_none()
                    .w(px(LIST_WIDTH))
                    .h_full(),
            ),
        )
        .child(pane.children(self.settings.as_ref().map(|settings| {
            div()
                .absolute()
                .inset_0()
                .occlude()
                .child(settings.view.clone())
        })))
    }
}
