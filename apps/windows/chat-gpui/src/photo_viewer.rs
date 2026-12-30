use std::{
    collections::HashMap,
    sync::Arc,
    time::{Duration, Instant},
};

use gpui::{
    Bounds, Context, Corners, DismissEvent, EventEmitter, FocusHandle, InteractiveElement,
    IntoElement, KeyDownEvent, MouseButton, MouseDownEvent, MouseMoveEvent, ParentElement, Pixels,
    Point, Render, RenderImage, ScrollEvent, Size, Styled, Task, Window, canvas, div, point, px,
    size,
};

use crate::{
    data::Photo,
    images::{decode_photo, download, find_any},
    message_row::fit,
    ui::{curve, wheel_distance},
};

const MAX_ZOOM: f32 = 5.;
const CLICK_ZOOM: f32 = 2.5;
const WHEEL_ZOOM: f32 = 0.002;
const OPEN_TIME: Duration = Duration::from_millis(250);
const PAGE_TIME: Duration = Duration::from_millis(300);

// where a photo of the chat is, and its place in the list if it is on screen
pub struct ViewerPhoto {
    pub photo: Photo,
    pub place: Option<Bounds<Pixels>>,
}

#[derive(Clone, Copy, PartialEq)]
struct Zoom {
    scale: f32,
    x: f32,
    y: f32,
}

const FITTED: Zoom = Zoom {
    scale: 1.,
    x: 0.,
    y: 0.,
};

#[derive(Default)]
struct Page {
    bytes: Option<Arc<Vec<u8>>>,
    image: Option<Arc<RenderImage>>,
    is_full: bool,
    task: Option<Task<()>>,
}

pub struct PhotoViewer {
    photos: Vec<ViewerPhoto>,
    index: usize,
    source: Bounds<Pixels>,
    pages: HashMap<usize, Page>,
    opened: Instant,
    closed: Option<Instant>,
    paged: Option<(f32, Instant)>,
    zoom: Zoom,
    zoomed: Option<(Zoom, Instant)>,
    dragged: Option<Point<Pixels>>,
    focus: FocusHandle,
}

impl EventEmitter<DismissEvent> for PhotoViewer {}

fn progress_of(start: Instant, duration: Duration) -> f32 {
    (start.elapsed().as_secs_f32() / duration.as_secs_f32()).min(1.)
}

fn mix(from: f32, to: f32, share: f32) -> f32 {
    from + (to - from) * share
}

pub fn mix_bounds(from: Bounds<Pixels>, to: Bounds<Pixels>, share: f32) -> Bounds<Pixels> {
    Bounds::new(
        from.origin + (to.origin - from.origin) * share,
        size(
            from.size.width + (to.size.width - from.size.width) * share,
            from.size.height + (to.size.height - from.size.height) * share,
        ),
    )
}

pub fn fit_bounds(width: f32, height: f32, area: Size<Pixels>) -> Bounds<Pixels> {
    let (width, height) = fit(width, height, area.width.into(), area.height.into());

    Bounds::new(
        point(
            (area.width - px(width)) / 2.,
            (area.height - px(height)) / 2.,
        ),
        size(px(width), px(height)),
    )
}

impl PhotoViewer {
    pub fn new(
        photos: Vec<ViewerPhoto>,
        index: usize,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Self {
        let focus = cx.focus_handle();
        window.focus(&focus, cx);
        cx.on_release(|this, cx| {
            for (_, page) in this.pages.drain() {
                if let Some(image) = page.image {
                    cx.drop_image(image, None);
                }
            }
        })
        .detach();

        let mut viewer = Self {
            source: photos[index].place.unwrap(),
            photos,
            index,
            pages: HashMap::new(),
            opened: Instant::now(),
            closed: None,
            paged: None,
            zoom: FITTED,
            zoomed: None,
            dragged: None,
            focus,
        };
        viewer.load_pages(window, cx);

        viewer
    }

    // the current photo and its neighbours, all others are dropped
    fn load_pages(&mut self, window: &Window, cx: &mut Context<Self>) {
        let near = self.index.saturating_sub(1)..(self.index + 2).min(self.photos.len());
        let far: Vec<_> = self
            .pages
            .keys()
            .copied()
            .filter(|page| !near.contains(page))
            .collect();

        for page in far {
            if let Some(image) = self.pages.remove(&page).unwrap().image {
                cx.drop_image(image, None);
            }
        }

        for page in near {
            if !self.pages.contains_key(&page) {
                self.load_page(page, window, cx);
            }
        }
    }

    fn load_page(&mut self, index: usize, window: &Window, cx: &mut Context<Self>) {
        let photo = &self.photos[index].photo;
        let file = photo.file.clone();
        let area = fit_bounds(photo.width, photo.height, window.viewport_size()).size;
        let width = (f32::from(area.width) * window.scale_factor()).ceil() as u32;
        let height = (f32::from(area.height) * window.scale_factor()).ceil() as u32;
        let task = cx.spawn(async move |this, cx| {
            let loaded = cx
                .background_executor()
                .spawn(async move {
                    let bytes = download(file).await?;
                    let image = decode_photo(&bytes, width, height)?;

                    Some((Arc::new(bytes), Arc::new(image)))
                })
                .await;

            this.update(cx, |this, cx| {
                if let Some((bytes, image)) = loaded
                    && let Some(page) = this.pages.get_mut(&index)
                {
                    page.bytes = Some(bytes);
                    page.image = Some(image);
                    page.task = None;
                    cx.notify();
                }
            })
            .ok();
        });
        self.pages.insert(
            index,
            Page {
                task: Some(task),
                ..Default::default()
            },
        );
    }

    // a photo that is shown larger than it was decoded is decoded in full size
    fn sharpen(&mut self, shown_width: f32, cx: &mut Context<Self>) {
        let index = self.index;
        let photo = &self.photos[index].photo;
        let (width, height) = (photo.width as u32, photo.height as u32);
        let Some(page) = self.pages.get_mut(&index) else {
            return;
        };
        let (Some(bytes), Some(image)) = (&page.bytes, &page.image) else {
            return;
        };

        if page.is_full || shown_width <= image.size(0).width.0 as f32 + 1. {
            return;
        }

        page.is_full = true;

        let bytes = bytes.clone();
        page.task = Some(cx.spawn(async move |this, cx| {
            let image = cx
                .background_executor()
                .spawn(async move { decode_photo(&bytes, width, height).map(Arc::new) })
                .await;

            this.update(cx, |this, cx| {
                let Some(page) = this.pages.get_mut(&index) else {
                    return;
                };

                if let Some(previous) = std::mem::replace(&mut page.image, image) {
                    cx.drop_image(previous, None);
                }

                cx.notify();
            })
            .ok();
        }));
    }

    fn shown_zoom(&self) -> Zoom {
        let Some((from, started)) = self.zoomed else {
            return self.zoom;
        };
        let share = curve(progress_of(started, OPEN_TIME));

        Zoom {
            scale: mix(from.scale, self.zoom.scale, share),
            x: mix(from.x, self.zoom.x, share),
            y: mix(from.y, self.zoom.y, share),
        }
    }

    fn shown_page(&self) -> f32 {
        let index = self.index as f32;

        self.paged.map_or(index, |(from, started)| {
            mix(from, index, curve(progress_of(started, PAGE_TIME)))
        })
    }

    fn set_zoom(&mut self, zoom: Zoom, window: &Window, cx: &mut Context<Self>) {
        let photo = &self.photos[self.index].photo;
        let area = window.viewport_size();
        let fitted = fit_bounds(photo.width, photo.height, area).size;
        let limit = |value: f32, fitted: Pixels, area: Pixels| {
            let maximum = ((f32::from(fitted) * zoom.scale - f32::from(area)) / 2.).max(0.);

            value.clamp(-maximum, maximum)
        };
        self.zoomed = None;
        self.zoom = Zoom {
            scale: zoom.scale,
            x: limit(zoom.x, fitted.width, area.width),
            y: limit(zoom.y, fitted.height, area.height),
        };
        cx.notify();
    }

    fn zoom_at(
        &mut self,
        position: Point<Pixels>,
        scale: f32,
        window: &Window,
        cx: &mut Context<Self>,
    ) {
        let area = window.viewport_size();
        let x = f32::from(position.x - area.width / 2.);
        let y = f32::from(position.y - area.height / 2.);
        let factor = scale / self.zoom.scale;
        let zoom = Zoom {
            scale,
            x: x - (x - self.zoom.x) * factor,
            y: y - (y - self.zoom.y) * factor,
        };
        self.set_zoom(zoom, window, cx);
    }

    fn turn(&mut self, step: isize, window: &Window, cx: &mut Context<Self>) {
        let Some(next) = self.index.checked_add_signed(step) else {
            return;
        };

        if next >= self.photos.len() || self.closed.is_some() {
            return;
        }

        self.paged = Some((self.shown_page(), Instant::now()));
        self.index = next;
        self.zoom = FITTED;
        self.zoomed = None;
        self.load_pages(window, cx);
        cx.notify();
    }

    fn close(&mut self, cx: &mut Context<Self>) {
        self.zoom = FITTED;
        self.zoomed = None;
        self.paged = None;
        self.closed.get_or_insert_with(Instant::now);
        cx.notify();
    }

    fn handle_key(&mut self, event: &KeyDownEvent, window: &mut Window, cx: &mut Context<Self>) {
        match event.keystroke.key.as_str() {
            "left" => self.turn(-1, window, cx),
            "right" => self.turn(1, window, cx),
            "escape" => self.close(cx),
            _ => {}
        }
    }

    fn handle_press(
        &mut self,
        event: &MouseDownEvent,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        self.dragged = Some(event.position);

        if event.click_count == 2 {
            let from = self.shown_zoom();
            let scale = if self.zoom.scale > 1. { 1. } else { CLICK_ZOOM };
            self.zoom_at(event.position, scale, window, cx);
            self.zoomed = Some((from, Instant::now()));
        }
    }

    fn handle_move(&mut self, event: &MouseMoveEvent, window: &mut Window, cx: &mut Context<Self>) {
        let Some(last) = self.dragged else {
            return;
        };

        if event.pressed_button != Some(MouseButton::Left) || self.zoom.scale == 1. {
            return;
        }

        self.dragged = Some(event.position);

        let zoom = Zoom {
            x: self.zoom.x + f32::from(event.position.x - last.x),
            y: self.zoom.y + f32::from(event.position.y - last.y),
            ..self.zoom
        };
        self.set_zoom(zoom, window, cx);
    }

    fn handle_wheel(&mut self, event: &ScrollEvent, window: &mut Window, cx: &mut Context<Self>) {
        if !event.modifiers.control {
            return;
        }

        let factor = (-f32::from(wheel_distance(event)) * WHEEL_ZOOM).exp();
        let scale = (self.zoom.scale * factor).clamp(1., MAX_ZOOM);
        self.zoom_at(event.position, scale, window, cx);
    }
}

impl Render for PhotoViewer {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let area = window.viewport_size();
        let opening = progress_of(self.opened, OPEN_TIME);
        let closing = self
            .closed
            .map_or(0., |closed| progress_of(closed, OPEN_TIME));
        let is_moving = opening < 1.
            || self.closed.is_some()
            || self
                .paged
                .is_some_and(|(_, started)| started.elapsed() < PAGE_TIME)
            || self
                .zoomed
                .is_some_and(|(_, started)| started.elapsed() < OPEN_TIME);

        if closing == 1. {
            cx.emit(DismissEvent);
        } else if is_moving {
            window.request_animation_frame();
        }

        let shown_page = self.shown_page();
        let zoom = self.shown_zoom();
        let shown = if self.closed.is_some() {
            curve(1. - closing)
        } else {
            curve(opening)
        };
        let mut images = vec![];

        for (&index, page) in &self.pages {
            let ViewerPhoto { photo, place } = &self.photos[index];
            let offset = area.width * (index as f32 - shown_page);

            if offset.abs() >= area.width {
                continue;
            }

            let Some(image) = page.image.clone().or_else(|| find_any(&photo.file, cx)) else {
                continue;
            };
            let mut bounds = fit_bounds(photo.width, photo.height, area);

            if index == self.index {
                let Size { width, height } = bounds.size;
                bounds.origin.x += px(zoom.x) - width * (zoom.scale - 1.) / 2.;
                bounds.origin.y += px(zoom.y) - height * (zoom.scale - 1.) / 2.;
                bounds.size = size(width * zoom.scale, height * zoom.scale);

                if shown < 1. {
                    let place = if self.closed.is_some() {
                        place.unwrap_or(self.source)
                    } else {
                        self.source
                    };
                    bounds = mix_bounds(place, bounds, shown);
                }
            }

            bounds.origin.x += offset;
            images.push((bounds, image));
        }

        let photo = &self.photos[self.index].photo;
        let fitted = fit_bounds(photo.width, photo.height, area).size.width;
        self.sharpen(
            f32::from(fitted) * self.zoom.scale * window.scale_factor(),
            cx,
        );

        div()
            .size_full()
            .bg(gpui::black())
            .overflow_hidden()
            .track_focus(&self.focus)
            .on_key_down(cx.listener(Self::handle_key))
            .on_mouse_down(MouseButton::Left, cx.listener(Self::handle_press))
            .on_mouse_move(cx.listener(Self::handle_move))
            .on_scroll(cx.listener(Self::handle_wheel))
            .child(
                canvas(
                    |_, _, _| (),
                    move |_, _, window, _| {
                        for (bounds, image) in images {
                            window
                                .paint_image(bounds, bounds, Corners::default(), image, 0, false)
                                .ok();
                        }
                    },
                )
                .size_full(),
            )
    }
}
