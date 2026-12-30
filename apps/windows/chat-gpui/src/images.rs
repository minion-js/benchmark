use std::{
    collections::HashMap,
    io::{BufReader, Cursor, Read},
    sync::{Arc, LazyLock},
    time::{Duration, Instant},
};

use fast_image_resize::{PixelType, ResizeOptions, Resizer, images::Image};
use futures::{
    FutureExt,
    future::{Shared, WeakShared},
};
use gpui::{
    App, Bounds, Corners, Entity, Global, IntoElement, Pixels, RenderImage, SharedString, Styled,
    Task, Window, canvas, fill, px,
};
use image::{
    AnimationDecoder, Frame, ImageDecoder, RgbaImage,
    codecs::{jpeg::JpegDecoder, webp::WebPDecoder},
};
use smol::lock::Semaphore;

use crate::{data::media_url, theme::Palette};

const MAX_REQUESTS: usize = 6;
const MAX_CACHE_BYTES: usize = 96 * 1024 * 1024;

static REQUESTS: Semaphore = Semaphore::new(MAX_REQUESTS);
static AGENT: LazyLock<ureq::Agent> = LazyLock::new(|| {
    ureq::Agent::config_builder()
        .max_idle_connections_per_host(MAX_REQUESTS)
        .build()
        .into()
});

#[derive(Clone, PartialEq, Eq, Hash)]
struct Key {
    file: SharedString,
    width: u32,
    height: u32,
}

type Loading = Shared<Task<Option<Arc<RenderImage>>>>;

struct Cached {
    image: Arc<RenderImage>,
    bytes: usize,
    used: Instant,
}

#[derive(Default)]
struct ImageCache {
    images: HashMap<Key, Cached>,
    loading: HashMap<Key, WeakShared<Task<Option<Arc<RenderImage>>>>>,
    bytes: usize,
}

impl Global for ImageCache {}

// lives as long as its element is drawn, so that a waiting request ends with its row
struct RemoteImage {
    key: Key,
    image: Option<Arc<RenderImage>>,
    started: Instant,
    _task: Option<Task<()>>,
}

pub fn init(cx: &mut App) {
    cx.set_global(ImageCache::default());
}

pub async fn download(file: SharedString) -> Option<Vec<u8>> {
    let _permit = REQUESTS.acquire().await;
    let response = AGENT.get(media_url(&file)).call().ok()?;
    let mut bytes = vec![];
    response
        .into_body()
        .into_reader()
        .read_to_end(&mut bytes)
        .ok()?;

    Some(bytes)
}

fn to_bgra(mut image: RgbaImage) -> Frame {
    for pixel in image.pixels_mut() {
        pixel.0.swap(0, 2);
    }

    Frame::new(image)
}

// scales the image to cover the size and cuts what sticks out
fn cover(image: RgbaImage, width: u32, height: u32) -> Option<RgbaImage> {
    if image.width() <= width && image.height() <= height {
        return Some(image);
    }

    let source = Image::from_vec_u8(
        image.width(),
        image.height(),
        image.into_raw(),
        PixelType::U8x4,
    )
    .ok()?;
    let mut target = Image::new(width, height, PixelType::U8x4);
    let options = ResizeOptions::new().fit_into_destination(None);
    Resizer::new().resize(&source, &mut target, &options).ok()?;

    RgbaImage::from_raw(width, height, target.into_vec())
}

pub fn decode_photo(bytes: &[u8], width: u32, height: u32) -> Option<RenderImage> {
    let decoder = JpegDecoder::new(Cursor::new(bytes)).ok()?;
    let (full_width, full_height) = decoder.dimensions();
    let image = image::DynamicImage::from_decoder(decoder)
        .ok()?
        .into_rgba8();
    let size = (width.min(full_width), height.min(full_height));

    Some(RenderImage::new([to_bgra(cover(image, size.0, size.1)?)]))
}

fn decode_sticker(bytes: &[u8]) -> Option<RenderImage> {
    let decoder = WebPDecoder::new(BufReader::new(Cursor::new(bytes))).ok()?;
    let frames: Vec<_> = decoder
        .into_frames()
        .collect_frames()
        .ok()?
        .into_iter()
        .map(|frame| {
            let delay = frame.delay();

            Frame::from_parts(to_bgra(frame.into_buffer()).into_buffer(), 0, 0, delay)
        })
        .collect();

    Some(RenderImage::new(frames))
}

fn bytes_of(image: &RenderImage) -> usize {
    (0..image.frame_count())
        .map(|frame| image.as_bytes(frame).unwrap().len())
        .sum()
}

fn load(key: &Key, cx: &mut App) -> Loading {
    let cache = cx.global::<ImageCache>();

    if let Some(loading) = cache.loading.get(key).and_then(WeakShared::upgrade) {
        return loading;
    }

    let task = cx.background_executor().spawn({
        let key = key.clone();

        async move {
            let bytes = download(key.file.clone()).await?;
            let image = if key.file.ends_with(".webp") {
                decode_sticker(&bytes)
            } else {
                decode_photo(&bytes, key.width, key.height)
            };

            image.map(Arc::new)
        }
    });
    let loading = task.shared();

    if let Some(weak) = loading.downgrade() {
        cx.global_mut::<ImageCache>()
            .loading
            .insert(key.clone(), weak);
    }

    loading
}

fn store(key: Key, image: &Arc<RenderImage>, cx: &mut App) {
    let bytes = bytes_of(image);
    let cache = cx.global_mut::<ImageCache>();
    cache.loading.remove(&key);

    let cached = Cached {
        image: image.clone(),
        bytes,
        used: Instant::now(),
    };

    if cache.images.insert(key, cached).is_none() {
        cache.bytes += bytes;
    }

    let mut dropped = vec![];

    while cache.bytes > MAX_CACHE_BYTES && cache.images.len() > 1 {
        let oldest = cache
            .images
            .iter()
            .min_by_key(|(_, cached)| cached.used)
            .map(|(key, _)| key.clone())
            .unwrap();
        let cached = cache.images.remove(&oldest).unwrap();
        cache.bytes -= cached.bytes;
        dropped.push(cached.image);
    }

    for image in dropped {
        cx.drop_image(image, None);
    }
}

fn find(key: &Key, cx: &mut App) -> Option<Arc<RenderImage>> {
    let cached = cx.global_mut::<ImageCache>().images.get_mut(key)?;
    cached.used = Instant::now();

    Some(cached.image.clone())
}

fn use_image(key: Key, window: &mut Window, cx: &mut App) -> Entity<RemoteImage> {
    let id = SharedString::from(format!("{}-{}x{}", key.file, key.width, key.height));

    window.use_keyed_state(id, cx, |_, cx| {
        let image = find(&key, cx);
        let task = image.is_none().then(|| {
            let loading = load(&key, cx);

            cx.spawn(async move |this, cx| {
                let image = loading.await;
                this.update(cx, |this: &mut RemoteImage, cx| {
                    if let Some(image) = &image
                        && find(&this.key, cx).is_none()
                    {
                        store(this.key.clone(), image, cx);
                    }

                    this.image = image;
                    this.started = Instant::now();
                    cx.notify();
                })
                .ok();
            })
        });

        RemoteImage {
            key,
            image,
            started: Instant::now(),
            _task: task,
        }
    })
}

// the frame of an endless animation at this time, and how long it stays
fn frame_at(image: &RenderImage, elapsed: Duration) -> usize {
    let delays: Vec<Duration> = (0..image.frame_count())
        .map(|frame| image.delay(frame).into())
        .collect();
    let total: Duration = delays.iter().sum();
    let mut rest = Duration::from_nanos((elapsed.as_nanos() % total.as_nanos()) as u64);

    delays
        .iter()
        .position(|&delay| {
            let is_shown = rest < delay;
            rest = rest.saturating_sub(delay);

            is_shown
        })
        .unwrap_or(0)
}

// requested when it is about to be drawn, which rows that are only measured are not
pub fn remote_image(file: &SharedString, radius: f32) -> impl IntoElement + Styled {
    let file = file.clone();
    let is_sticker = file.ends_with(".webp");

    canvas(
        move |bounds: Bounds<Pixels>, window, cx| {
            let scale = window.scale_factor();
            let key = Key {
                file,
                width: (f32::from(bounds.size.width) * scale).round() as u32,
                height: (f32::from(bounds.size.height) * scale).round() as u32,
            };
            let state = use_image(key, window, cx).read(cx);

            (state.image.clone(), state.started)
        },
        move |bounds, (image, started), window, cx| {
            let radii = Corners::all(px(radius));

            let Some(image) = image else {
                window.paint_quad(fill(bounds, Palette::of(cx).placeholder).corner_radii(radii));
                return;
            };
            let mut frame = 0;

            if is_sticker {
                frame = frame_at(&image, started.elapsed());
                window.request_animation_frame();
            }

            window
                .paint_image(bounds, bounds, radii, image, frame, false)
                .ok();
        },
    )
}

// the photo in any size, to show something until the right one is there
pub fn find_any(file: &SharedString, cx: &App) -> Option<Arc<RenderImage>> {
    let images = &cx.global::<ImageCache>().images;

    images
        .iter()
        .find(|(key, _)| key.file == *file)
        .map(|(_, cached)| cached.image.clone())
}
