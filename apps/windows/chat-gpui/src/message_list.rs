use std::{
    cell::Cell,
    collections::HashMap,
    rc::Rc,
    time::{Duration, Instant},
};

use gpui::{
    AnyElement, AnyView, App, AppContext, AvailableSpace, Bounds, Context, DismissEvent, Entity,
    IntoElement, ListAlignment, ListOffset, ListState, ParentElement, Pixels, Point, Render,
    SharedString, StatefulInteractiveElement, Styled, Subscription, Window, WindowVisibility,
    canvas, deferred, div, list, point, px, size,
};

use crate::{
    data::{Content, Message, Video},
    fullscreen_video::FullscreenVideo,
    message_menu::MessageMenu,
    photo_viewer::{PhotoViewer, ViewerPhoto},
    theme::Palette,
    ui::{HEADER_HEIGHT, badge, curve, icon_button, wheel_area, wheel_distance},
    video_playlist::VideoPlaylist,
    voice_player::VoicePlayer,
};

const COMPOSER_HEIGHT: f32 = 56.;
const NEAR_END: f32 = 80.;
const END_PADDING: f32 = 12.;
const ENTER_TIME: Duration = Duration::from_millis(180);
const ENTER_OFFSET: f32 = 12.;

pub struct MessageList {
    pub messages: Rc<Vec<Message>>,
    pub(crate) is_group: bool,
    pub(crate) text_widths: HashMap<usize, Pixels>,
    state: ListState,
    // the visible part, without header and composer
    area: Rc<Cell<Bounds<Pixels>>>,
    list_height: Pixels,
    entering: HashMap<usize, Instant>,
    centred: Option<usize>,
    new_count: u32,
    menu: Option<(Entity<MessageMenu>, Subscription)>,
    // photo viewer or full-screen video
    overlay: Option<(AnyView, Subscription)>,
    pub(crate) photo_places: HashMap<usize, Bounds<Pixels>>,
    pub(crate) videos: Entity<VideoPlaylist>,
    pub(crate) voice: Entity<VoicePlayer>,
    _subscriptions: [Subscription; 3],
}

impl MessageList {
    pub fn new(
        messages: Vec<Message>,
        is_group: bool,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Self {
        let area: Rc<Cell<Bounds<Pixels>>> = Rc::default();
        let videos = cx.new(|cx| VideoPlaylist::new(area.clone(), cx));
        let voice = cx.new(|_| VoicePlayer::default());
        let subscriptions = [
            cx.observe(&videos, |_, _, cx| cx.notify()),
            cx.observe(&voice, |_, _, cx| cx.notify()),
            cx.observe_window_visibility(window, |this, visibility, _, cx| {
                this.videos.update(cx, |videos, cx| {
                    videos.set_hidden(visibility == WindowVisibility::Hidden, cx);
                });
            }),
        ];
        // one row more for the space below the last message
        let state = ListState::new(
            messages.len() + 1,
            ListAlignment::Bottom,
            window.viewport_size().height,
        );

        Self {
            messages: Rc::new(messages),
            is_group,
            text_widths: HashMap::new(),
            state,
            area,
            list_height: px(0.),
            entering: HashMap::new(),
            centred: None,
            new_count: 0,
            menu: None,
            overlay: None,
            photo_places: HashMap::new(),
            videos,
            voice,
            _subscriptions: subscriptions,
        }
    }

    pub fn append(&mut self, message: Message, must_follow: bool, cx: &mut Context<Self>) {
        let index = self.messages.len();
        let is_near_end = self.is_near_end();
        Rc::make_mut(&mut self.messages).push(message);
        self.state.splice(index..index, 1);

        if is_near_end {
            self.entering.insert(index, Instant::now());
        }

        if is_near_end || must_follow {
            self.scroll_to_end();
        } else {
            self.new_count += 1;
        }

        cx.notify();
    }

    pub fn show_message(&mut self, index: usize, cx: &mut Context<Self>) {
        self.centred = Some(index);
        cx.notify();
    }

    pub fn open_menu(
        &mut self,
        text: SharedString,
        position: Point<Pixels>,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        let menu = cx.new(|cx| MessageMenu::new(text, position, window, cx));
        let closed = cx.subscribe(&menu, |this, _, _: &DismissEvent, cx| {
            this.menu = None;
            cx.notify();
        });
        self.menu = Some((menu, closed));
        cx.notify();
    }

    pub(crate) fn width(&self) -> Pixels {
        self.area.get().size.width
    }

    pub fn overlay(&self) -> Option<AnyView> {
        self.overlay.as_ref().map(|(view, _)| view.clone())
    }

    pub fn open_photo(&mut self, index: usize, window: &mut Window, cx: &mut Context<Self>) {
        let mut opened = 0;
        let mut photos = vec![];

        for (position, message) in self.messages.iter().enumerate() {
            let Content::Photo { photo } = &message.content else {
                continue;
            };

            if position == index {
                opened = photos.len();
            }

            photos.push(ViewerPhoto {
                photo: photo.clone(),
                place: self.photo_places.get(&position).copied(),
            });
        }

        let viewer = cx.new(|cx| PhotoViewer::new(photos, opened, window, cx));
        let closed = cx.subscribe(&viewer, |this, _, _: &DismissEvent, cx| {
            this.overlay = None;
            cx.notify();
        });
        self.overlay = Some((viewer.into(), closed));
        cx.notify();
    }

    pub fn open_video(
        &mut self,
        index: usize,
        video: Video,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        let (player, place) = self
            .videos
            .update(cx, |videos, _| videos.open(index, &video));
        let view = cx.new(|cx| FullscreenVideo::new(player, video, place, window, cx));
        let closed = cx.subscribe(&view, |this, _, _: &DismissEvent, cx| {
            this.overlay = None;
            this.videos
                .update(cx, |videos, _| videos.leave_full_screen());
            cx.notify();
        });
        self.overlay = Some((view.into(), closed));
        cx.notify();
    }

    fn is_near_end(&self) -> bool {
        let top = -self.state.scroll_px_offset_for_scrollbar().y;

        self.state.max_offset_for_scrollbar().y - top <= px(NEAR_END)
    }

    fn scroll_to_end(&mut self) {
        self.new_count = 0;
        self.state.scroll_to_end();
    }

    fn scroll_by(&mut self, distance: Pixels, cx: &mut Context<Self>) {
        let top = self.state.scroll_px_offset_for_scrollbar().y - distance;
        self.state.set_offset_from_scrollbar(point(px(0.), top));

        if self.is_near_end() {
            self.new_count = 0;
        }

        cx.notify();
    }

    // before the list is laid out, so that the message is at its place in the same frame
    fn center(&mut self, index: usize, window: &mut Window, cx: &mut Context<Self>) {
        let area = self.area.get().size;
        let hidden = self.list_height - area.height;
        let mut measure = |this: &mut Self, index| {
            this.render_message(index, window, cx).layout_as_root(
                size(
                    AvailableSpace::Definite(area.width),
                    AvailableSpace::MinContent,
                ),
                window,
                cx,
            )
        };
        let mut space = hidden + (area.height - measure(self, index).height) / 2.;
        let mut first = index;

        while space > px(0.) && first > 0 {
            first -= 1;
            space -= measure(self, first).height;
        }

        self.state.scroll_to(ListOffset {
            item_ix: first,
            offset_in_item: (-space).max(px(0.)),
        });
    }

    fn render_item(
        &mut self,
        index: usize,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        if index == self.messages.len() {
            return div().h(px(END_PADDING)).into_any_element();
        }

        if index == 0 {
            // the list keeps its height when the composer grows, its first rows stay reachable
            let hidden = self.list_height - self.area.get().size.height;

            return div()
                .pt(hidden.max(px(0.)))
                .child(self.render_message(index, window, cx))
                .into_any_element();
        }

        let Some(started) = self.entering.get(&index) else {
            return self.render_message(index, window, cx);
        };
        let progress = started.elapsed().as_secs_f32() / ENTER_TIME.as_secs_f32();

        if progress >= 1. {
            self.entering.remove(&index);

            return self.render_message(index, window, cx);
        }

        window.request_animation_frame();

        // the row grows, which moves the others up, while its content comes from below
        let shown = curve(progress);
        let space = size(
            AvailableSpace::Definite(self.area.get().size.width),
            AvailableSpace::MinContent,
        );
        let height = self
            .render_message(index, window, cx)
            .layout_as_root(space, window, cx)
            .height;

        div()
            .relative()
            .h(height * shown)
            .child(
                div()
                    .absolute()
                    .left_0()
                    .right_0()
                    .top(height * (shown - 1.) + px(ENTER_OFFSET * (1. - shown)))
                    .opacity(shown)
                    .child(self.render_message(index, window, cx)),
            )
            .into_any_element()
    }

    fn render_new_messages(&self, palette: &Palette, cx: &Context<Self>) -> impl IntoElement {
        let button = icon_button("new-messages", "arrow-down", palette.muted)
            .rounded_full()
            .border_1()
            .border_color(palette.line)
            .bg(palette.background)
            .on_click(cx.listener(|this, _, _, cx| {
                this.scroll_to_end();
                cx.notify();
            }));

        // a border is painted over the children, so the badge is not one of them
        div()
            .absolute()
            .right(px(16.))
            .bottom(px(16.))
            .child(button)
            .child(
                div()
                    .absolute()
                    .bottom(px(31.))
                    .left_0()
                    .right_0()
                    .flex()
                    .justify_center()
                    .child(badge(self.new_count, palette)),
            )
    }
}

impl Render for MessageList {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let palette = Palette::of(cx);
        let this = cx.entity();
        let view = this.clone();
        let videos = self.videos.clone();
        // the list keeps the height it has above a composer of one line and is cut at its top,
        // so its bottom edge stays in place when the composer grows
        self.list_height = window.viewport_size().height - px(HEADER_HEIGHT + COMPOSER_HEIGHT);

        div()
            .relative()
            .size_full()
            .overflow_hidden()
            .child(
                canvas(
                    move |bounds, window, cx| {
                        this.update(cx, |this, cx| {
                            this.area.set(bounds);
                            this.photo_places.clear();
                            this.videos.update(cx, |videos, _| videos.start_layout());

                            if let Some(index) = this.centred.take() {
                                this.center(index, window, cx);
                            }
                        });
                    },
                    |_, _, _, _| (),
                )
                .absolute()
                .size_full(),
            )
            .child(
                div()
                    .absolute()
                    .bottom_0()
                    .left_0()
                    .right_0()
                    .h(self.list_height)
                    .child(list(self.state.clone(), cx.processor(Self::render_item)).size_full()),
            )
            .child(canvas(
                move |_, _, cx| videos.update(cx, VideoPlaylist::finish_layout),
                |_, _, _, _| (),
            ))
            .child(wheel_area(move |event, _, cx: &mut App| {
                let distance = wheel_distance(event);
                view.update(cx, |this, cx| this.scroll_by(distance, cx));
            }))
            .children((self.new_count > 0).then(|| self.render_new_messages(&palette, cx)))
            .children(self.menu.as_ref().map(|(menu, _)| {
                // above the whole window
                deferred(
                    gpui::anchored()
                        .position(point(px(0.), px(0.)))
                        .child(menu.clone()),
                )
            }))
    }
}
