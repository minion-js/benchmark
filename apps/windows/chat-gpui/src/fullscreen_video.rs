use std::{
    cell::Cell,
    rc::Rc,
    time::{Duration, Instant},
};

use gpui::{
    AnyElement, Bounds, Context, Corners, DismissEvent, Div, EventEmitter, FocusHandle,
    InteractiveElement, IntoElement, KeyDownEvent, MouseButton, MouseMoveEvent, ParentElement,
    Pixels, Point, Render, Size, Stateful, StatefulInteractiveElement, Styled, Task, Window,
    canvas, div, px, relative, rgb, rgba,
};
use windows::Win32::UI::WindowsAndMessaging::ShowCursor;

use crate::{
    data::Video,
    photo_viewer::{fit_bounds, mix_bounds},
    theme::Palette,
    time::format_duration,
    ui::{curve, icon_button},
    video_player::VideoPlayer,
};

const MOVE_TIME: Duration = Duration::from_millis(250);
const HIDE_TIME: Duration = Duration::from_secs(2);
const START_VOLUME: f64 = 0.5;
const VOLUME_STEP: f64 = 0.1;
const SEEK_SECONDS: f64 = 10.;

#[derive(Clone, Copy, PartialEq)]
enum Stage {
    // until the window fills the monitor
    Entering,
    Opening(Instant),
    Open,
    Closing(Instant),
    // until the window has its old size again
    Leaving,
}

pub struct FullscreenVideo {
    player: Rc<VideoPlayer>,
    video: Video,
    // the place in the list, in the window and on the monitor
    place: Bounds<Pixels>,
    source: Bounds<Pixels>,
    window_origin: Point<Pixels>,
    window_size: Size<Pixels>,
    stage: Stage,
    has_controls: bool,
    is_cursor_hidden: bool,
    pointer: Option<Point<Pixels>>,
    focus: FocusHandle,
    _hide: Option<Task<()>>,
}

impl EventEmitter<DismissEvent> for FullscreenVideo {}

impl FullscreenVideo {
    pub fn new(
        player: Rc<VideoPlayer>,
        video: Video,
        source: Bounds<Pixels>,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Self {
        let focus = cx.focus_handle();
        window.focus(&focus, cx);
        let window_origin = window.bounds().origin;
        let window_size = window.viewport_size();
        window.toggle_fullscreen();
        player.set_playing(true);

        Self {
            player,
            video,
            place: source,
            source,
            window_origin,
            window_size,
            stage: Stage::Entering,
            has_controls: false,
            is_cursor_hidden: false,
            pointer: None,
            focus,
            _hide: None,
        }
    }

    fn close(&mut self, cx: &mut Context<Self>) {
        if self.stage != Stage::Open {
            return;
        }

        self.player.set_muted(true);
        self.player.set_playing(true);
        self.stage = Stage::Closing(Instant::now());
        cx.notify();
    }

    fn show_controls(&mut self, cx: &mut Context<Self>) {
        self.has_controls = true;
        self._hide = Some(cx.spawn(async move |this, cx| {
            cx.background_executor().timer(HIDE_TIME).await;
            this.update(cx, |this, cx| {
                this.has_controls = false;
                cx.notify();
            })
            .ok();
        }));
        cx.notify();
    }

    fn handle_move(&mut self, event: &MouseMoveEvent, _: &mut Window, cx: &mut Context<Self>) {
        // a move is also reported when the window changes under a resting pointer
        let last = self.pointer.replace(event.position);

        if self.stage == Stage::Open && last.is_some_and(|last| last != event.position) {
            self.show_controls(cx);
        }
    }

    fn handle_key(&mut self, event: &KeyDownEvent, _: &mut Window, cx: &mut Context<Self>) {
        let player = &self.player;

        match event.keystroke.key.as_str() {
            "space" => player.set_playing(!player.is_playing()),
            "right" => player.seek(player.position() + SEEK_SECONDS),
            "left" => player.seek(player.position() - SEEK_SECONDS),
            "up" => player.set_volume(player.volume() + VOLUME_STEP),
            "down" => player.set_volume(player.volume() - VOLUME_STEP),
            "m" => player.set_muted(!player.is_muted()),
            "escape" => self.close(cx),
            _ => return,
        }

        cx.notify();
    }

    // gpui has no hidden cursor style
    fn set_cursor_hidden(&mut self, is_hidden: bool) {
        if is_hidden != self.is_cursor_hidden {
            self.is_cursor_hidden = is_hidden;
            unsafe { ShowCursor(!is_hidden) };
        }
    }

    fn advance(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let area = window.viewport_size();

        match self.stage {
            Stage::Entering if window.is_fullscreen() && area != self.window_size => {
                self.source.origin += self.window_origin - window.bounds().origin;
                self.player.set_volume(START_VOLUME);
                self.player.set_muted(false);
                self.stage = Stage::Opening(Instant::now());
            }
            Stage::Opening(started) if started.elapsed() >= MOVE_TIME => self.stage = Stage::Open,
            Stage::Closing(started) if started.elapsed() >= MOVE_TIME => {
                window.toggle_fullscreen();
                self.stage = Stage::Leaving;
            }
            Stage::Leaving if area == self.window_size => cx.emit(DismissEvent),
            _ => {}
        }
    }

    fn video_bounds(&self, area: Size<Pixels>) -> Bounds<Pixels> {
        let full = fit_bounds(self.video.width, self.video.height, area);
        let share =
            |started: Instant| (started.elapsed().as_secs_f32() / MOVE_TIME.as_secs_f32()).min(1.);

        match self.stage {
            Stage::Entering => self.source,
            Stage::Opening(started) => mix_bounds(self.source, full, curve(share(started))),
            Stage::Open => full,
            Stage::Closing(started) => mix_bounds(self.source, full, curve(1. - share(started))),
            Stage::Leaving if area == self.window_size => self.place,
            Stage::Leaving => self.source,
        }
    }

    fn render_slider(
        &self,
        id: &'static str,
        share: f32,
        palette: &Palette,
        change: impl Fn(&VideoPlayer, f64) + 'static,
        cx: &Context<Self>,
    ) -> Stateful<Div> {
        let bounds = Rc::new(Cell::new(Bounds::<Pixels>::default()));
        let measured = bounds.clone();
        let change = Rc::new(move |this: &Self, position: Point<Pixels>| {
            let bounds = bounds.get();
            let share = (position.x - bounds.left()) / bounds.size.width;
            change(&this.player, f64::from(share).clamp(0., 1.));
        });
        let press = change.clone();

        div()
            .id(id)
            .relative()
            .h(px(40.))
            .flex()
            .items_center()
            .on_mouse_down(
                MouseButton::Left,
                cx.listener(move |this, event: &gpui::MouseDownEvent, _, cx| {
                    press(this, event.position);
                    cx.notify();
                }),
            )
            .on_mouse_move(cx.listener(move |this, event: &MouseMoveEvent, _, cx| {
                if event.pressed_button == Some(MouseButton::Left) {
                    change(this, event.position);
                    cx.notify();
                }
            }))
            .child(
                canvas(move |bounds, _, _| measured.set(bounds), |_, _, _, _| ())
                    .absolute()
                    .size_full(),
            )
            .child(
                div()
                    .w_full()
                    .h(px(4.))
                    .rounded(px(2.))
                    .bg(rgba(0xffffff4d))
                    .child(
                        div()
                            .h_full()
                            .w(relative(share))
                            .rounded(px(2.))
                            .bg(palette.accent),
                    ),
            )
    }

    fn render_controls(&self, cx: &Context<Self>) -> AnyElement {
        let palette = Palette::of(cx);
        let white = rgb(0xffffff);
        let player = &self.player;
        let duration = player.duration();
        let volume = if player.is_muted() {
            0.
        } else {
            player.volume()
        };
        let position = self
            .render_slider(
                "position",
                (player.position() / duration) as f32,
                &palette,
                move |player, share| player.seek(share * duration),
                cx,
            )
            .flex_1();
        let volume_slider = self
            .render_slider(
                "volume",
                volume as f32,
                &palette,
                VideoPlayer::set_volume,
                cx,
            )
            .w(px(96.));

        div()
            .absolute()
            .left_0()
            .right_0()
            .bottom_0()
            .h(px(72.))
            .px(px(16.))
            .flex()
            .items_center()
            .gap(px(12.))
            .bg(rgba(0x00000099))
            .text_color(white)
            .child(
                icon_button(
                    "play",
                    if player.is_playing() { "pause" } else { "play" },
                    white,
                )
                .on_click(cx.listener(|this, _, _, cx| {
                    this.player.set_playing(!this.player.is_playing());
                    cx.notify();
                })),
            )
            .child(format_duration(player.position() as f32))
            .child(position)
            .child(format_duration(duration as f32))
            .child(
                icon_button(
                    "mute",
                    if player.is_muted() {
                        "volume-x"
                    } else {
                        "volume-2"
                    },
                    white,
                )
                .on_click(cx.listener(|this, _, _, cx| {
                    this.player.set_muted(!this.player.is_muted());
                    cx.notify();
                })),
            )
            .child(volume_slider)
            .child(
                icon_button("exit", "minimize", white)
                    .on_click(cx.listener(|this, _, _, cx| this.close(cx))),
            )
            .into_any_element()
    }
}

impl Render for FullscreenVideo {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        self.advance(window, cx);
        window.request_animation_frame();

        let area = window.viewport_size();
        let bounds = self.video_bounds(area);

        // one decoding size for the whole animation
        if matches!(self.stage, Stage::Opening(_) | Stage::Open) {
            let full = fit_bounds(self.video.width, self.video.height, area).size;
            let scale = window.scale_factor();
            self.player.update(
                (f32::from(full.width) * scale).round() as u32,
                (f32::from(full.height) * scale).round() as u32,
                cx,
            );
        }

        let frame = self.player.frame();
        let is_open = self.stage == Stage::Open;
        self.set_cursor_hidden(is_open && !self.has_controls);

        div()
            .size_full()
            .relative()
            .bg(gpui::black())
            .track_focus(&self.focus)
            .on_key_down(cx.listener(Self::handle_key))
            .on_mouse_move(cx.listener(Self::handle_move))
            .child(
                canvas(
                    |_, _, _| (),
                    move |_, _, window, _| {
                        if let Some(frame) = frame {
                            window
                                .paint_image(bounds, bounds, Corners::default(), frame, 0, false)
                                .ok();
                        }
                    },
                )
                .size_full(),
            )
            .children((is_open && self.has_controls).then(|| self.render_controls(cx)))
    }
}
