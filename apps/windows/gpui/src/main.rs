#![windows_subsystem = "windows"]
mod data;
use data::*;
use gpui::{
    App, Bounds, FontWeight, MouseButton, ObjectFit, RenderImage, StyledImage, Window,
    WindowBounds, WindowOptions, div, img, point, prelude::*, px, rgb, size,
};
use std::{sync::Arc, time::Instant};
struct Bench {
    scroll: gpui::UniformListScrollHandle,
    times: Vec<f64>,
    phase: usize,
    start: Instant,
    photos: Vec<Arc<RenderImage>>,
}
impl Bench {
    fn advance(&mut self, x: f32) {
        self.phase = if self.phase == 0 {
            [1, 3, 5, 6, 8][(x / 192.) as usize]
        } else {
            self.phase + 1
        };
        self.times.clear();
        if self.phase == 3 {
            self.photos = (0..24)
                .map(|i| {
                    let mut pic = image::open(format!("photos/img_{i}.jpg"))
                        .unwrap()
                        .into_rgba8();
                    for p in pic.pixels_mut() {
                        p.0.swap(0, 2);
                    }
                    Arc::new(RenderImage::new([image::Frame::new(pic)]))
                })
                .collect();
        }
        self.start = Instant::now();
    }
    fn row(&self, i: usize) -> gpui::Div {
        let photo = matches!(self.phase, 3 | 4);
        let small = self.phase == 5;
        let h = if small {
            48.
        } else if photo {
            88.
        } else {
            72.
        };
        let mut row = div()
            .flex_none()
            .w_full()
            .h(px(h))
            .flex()
            .items_center()
            .px(px(16.))
            .gap(px(12.))
            .text_color(rgb(0x19232d));
        if photo {
            return row
                .child(
                    div()
                        .w(px(96.))
                        .h(px(72.))
                        .rounded(px(8.))
                        .overflow_hidden()
                        .child(
                            img(self.photos[i % 24].clone())
                                .size_full()
                                .object_fit(ObjectFit::Cover),
                        ),
                )
                .child(format!("Photo #{i}"));
        }
        row = row
            .child(
                div()
                    .size(px(if small { 32. } else { 48. }))
                    .rounded(px(if small { 8. } else { 24. }))
                    .bg(rgb(COLORS[i % 24])),
            )
            .child(
                div()
                    .flex_1()
                    .flex()
                    .flex_col()
                    .child(
                        div()
                            .text_size(px(if small { 15. } else { 16. }))
                            .line_height(px(20.))
                            .font_weight(FontWeight::BOLD)
                            .child(if small {
                                format!("Row {i}")
                            } else {
                                format!("Item #{i}")
                            }),
                    )
                    .child(
                        div()
                            .text_size(px(if small { 12. } else { 14. }))
                            .line_height(px(18.))
                            .text_color(rgb(0x5b6672))
                            .child(SUB[i % 5]),
                    ),
            );
        if !small {
            row = row.child(
                div()
                    .text_size(px(14.))
                    .child((i * 7919 % 10000).to_string()),
            );
        }
        row
    }
}
impl Render for Bench {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let p = self.phase;
        let t = self.start.elapsed().as_secs_f32().min(4.);
        if matches!(p, 2 | 4 | 8) && t < 4. {
            let ms = t as f64 * 1000.;
            self.times.push(ms);
            if ms > 3650. && ms < 3800. && !std::path::Path::new(&format!("times{p}.txt")).exists()
            {
                std::fs::write(format!("times{p}.txt"), format!("{:?}", self.times)).unwrap();
            }
            w.request_animation_frame();
        }
        let mut root = div()
            .size_full()
            .relative()
            .overflow_hidden()
            .font_family("Segoe UI")
            .text_size(px(16.))
            .bg(rgb(0xffffff))
            .on_mouse_down(
                MouseButton::Left,
                cx.listener(|s, e: &gpui::MouseDownEvent, _, cx| {
                    s.advance(e.position.x.into());
                    cx.notify()
                }),
            );
        if (1..=4).contains(&p) {
            if p == 2 || p == 4 {
                self.scroll
                    .0
                    .borrow()
                    .base_handle
                    .set_offset(point(px(0.), px(-(1800. * t).round())));
            }
            root = root.child(
                gpui::uniform_list(
                    "feed",
                    if p <= 2 { 1000 } else { 300 },
                    cx.processor(|s, range: std::ops::Range<usize>, _, _| {
                        range.map(|i| s.row(i)).collect::<Vec<_>>()
                    }),
                )
                .track_scroll(&self.scroll)
                .size_full(),
            );
        } else if p == 5 {
            root = root
                .flex()
                .flex_col()
                .children((0..600).map(|i| self.row(i)));
        } else if p == 6 || p == 7 {
            root = root.child(
                div()
                    .size_full()
                    .flex()
                    .items_center()
                    .justify_center()
                    .text_color(rgb(0x19232d))
                    .text_size(px(32.))
                    .child(format!("Count {}", p - 6)),
            );
        } else if p == 8 {
            for i in 0..300 {
                let x = (0.5 + 0.45 * (t * (0.5 + (i % 7) as f32 * 0.15) + i as f32).sin()) * 940.;
                let y =
                    (0.5 + 0.45 * (t * (0.4 + (i % 5) as f32 * 0.2) + i as f32 * 1.3).cos()) * 620.;
                root = root.child(
                    div()
                        .absolute()
                        .left(px(x))
                        .top(px(y))
                        .size(px(20.))
                        .rounded(px(4.))
                        .bg(rgb(COLORS[i % 24])),
                );
            }
        }
        root.child(
            div()
                .absolute()
                .top(px(0.))
                .left(px(0.))
                .size(px(12.))
                .bg(rgb(COLORS[p])),
        )
    }
}
fn main() {
    gpui_platform::application().run(|cx: &mut App| {
        let origin = std::env::var("BENCH_X").ok().map(|x| point(px(x.parse().unwrap()), px(166.)));
        let display_id = origin.map(|p| cx.displays().into_iter()
            .find(|d| d.bounds().contains(&p)).expect("Benchmark display missing").id());
        let bounds = Bounds::new(origin.unwrap_or(point(px(40.), px(40.))), size(px(960.), px(640.)));
        cx.open_window(
            WindowOptions {
                display_id,
                window_bounds: Some(WindowBounds::Windowed(bounds)),
                inactive_frame_interval: None,
                ..Default::default()
            },
            |_, cx| {
                cx.new(|_| Bench {
                    times: vec![],
                    scroll: gpui::UniformListScrollHandle::new(),
                    phase: 0,
                    start: Instant::now(),
                    photos: vec![],
                })
            },
        )
        .detach_and_log_err(cx);
    });
}
