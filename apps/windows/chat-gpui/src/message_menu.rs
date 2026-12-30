use std::time::{Duration, Instant};

use gpui::{
    BoxShadow, ClipboardItem, Context, DismissEvent, EventEmitter, FocusHandle, InteractiveElement,
    IntoElement, KeyDownEvent, ParentElement, Pixels, Point, Render, SharedString,
    StatefulInteractiveElement, Styled, Window, div, hsla, point, px,
};

use crate::{theme::Palette, ui::curve};

const WIDTH: f32 = 200.;
const HEIGHT: f32 = 170.;
const START_SCALE: f32 = 0.9;
const OPEN_TIME: Duration = Duration::from_millis(150);
const CLOSE_TIME: Duration = Duration::from_millis(100);
const ITEMS: [&str; 4] = ["Reply", "Copy", "Forward", "Delete"];

pub struct MessageMenu {
    text: SharedString,
    position: Point<Pixels>,
    focus: FocusHandle,
    opened: Instant,
    closed: Option<Instant>,
}

impl EventEmitter<DismissEvent> for MessageMenu {}

impl MessageMenu {
    pub fn new(
        text: SharedString,
        position: Point<Pixels>,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Self {
        let focus = cx.focus_handle();
        window.focus(&focus, cx);

        Self {
            text,
            position,
            focus,
            opened: Instant::now(),
            closed: None,
        }
    }

    fn close(&mut self, cx: &mut Context<Self>) {
        self.closed.get_or_insert_with(Instant::now);
        cx.notify();
    }

    fn choose(&mut self, item: &str, cx: &mut Context<Self>) {
        if item == "Copy" && !self.text.is_empty() {
            cx.write_to_clipboard(ClipboardItem::new_string(self.text.to_string()));
        }

        self.close(cx);
    }
}

fn progress_of(start: Instant, duration: Duration) -> f32 {
    (start.elapsed().as_secs_f32() / duration.as_secs_f32()).min(1.)
}

impl Render for MessageMenu {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let palette = Palette::of(cx);
        let opening = progress_of(self.opened, OPEN_TIME);
        let closing = self
            .closed
            .map_or(0., |closed| progress_of(closed, CLOSE_TIME));

        if closing == 1. {
            cx.emit(DismissEvent);
        } else if opening < 1. || closing > 0. || self.closed.is_some() {
            window.request_animation_frame();
        }

        // gpui cannot scale an element, so every size is multiplied
        let shown = curve(opening);
        let scale = START_SCALE + (1. - START_SCALE) * shown;
        let scaled = |value: f32| px(value * scale);
        let area = window.viewport_size();
        let corner = point(
            self.position.x.min(area.width - px(WIDTH)),
            self.position.y.min(area.height - px(HEIGHT)),
        );
        let origin = self.position + (corner - self.position) * scale;
        let hover = palette.hover;

        div()
            .relative()
            .w(area.width)
            .h(area.height)
            .occlude()
            .track_focus(&self.focus)
            .on_key_down(cx.listener(|this, event: &KeyDownEvent, _, cx| {
                if event.keystroke.key == "escape" {
                    this.close(cx);
                }
            }))
            .on_any_mouse_down(cx.listener(|this, _, _, cx| this.close(cx)))
            .child(
                div()
                    .absolute()
                    .left(origin.x)
                    .top(origin.y)
                    .w(scaled(WIDTH))
                    .p(scaled(4.))
                    .rounded(scaled(8.))
                    .border_1()
                    .border_color(palette.line)
                    .bg(palette.background)
                    .opacity(shown * (1. - closing))
                    .shadow(vec![BoxShadow {
                        color: hsla(0., 0., 0., 0.2),
                        offset: point(px(0.), px(8.)),
                        blur_radius: px(24.),
                        spread_radius: px(0.),
                        inset: false,
                    }])
                    .on_any_mouse_down(|_, _, cx| cx.stop_propagation())
                    .children(ITEMS.map(|item| {
                        div()
                            .id(item)
                            .h(scaled(40.))
                            .px(scaled(12.))
                            .flex()
                            .items_center()
                            .rounded(scaled(4.))
                            .text_size(scaled(14.))
                            .hover(move |style| style.bg(hover))
                            .on_click(cx.listener(move |this, _, _, cx| this.choose(item, cx)))
                            .child(item)
                    })),
            )
    }
}
