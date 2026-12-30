use std::{
    cell::{Cell, RefCell},
    collections::HashMap,
    rc::Rc,
    sync::Arc,
};

use image::{DynamicImage, imageops::FilterType};
use moka::sync::Cache;
use slint::{Image, Rgb8Pixel, SharedPixelBuffer};
use tokio::runtime::Handle;

pub const MEDIA_URL: &str = "http://127.0.0.1:8787";

const CACHE_BYTES: u64 = 96 * 1024 * 1024;
const MAX_REQUESTS: usize = 6;
/// More than the images of two viewports. Older requests belong to rows that are gone.
const MAX_WAITING: usize = 48;

/// File and size in pixels that it has to cover.
type Key = (String, u32, u32);
type Listener = Box<dyn FnOnce()>;

/// What arrived, still packed for an animation, because Slint decodes that itself.
#[derive(Clone)]
enum Picture {
    Pixels(SharedPixelBuffer<Rgb8Pixel>),
    Animation(Arc<Vec<u8>>),
}

impl Picture {
    fn bytes(&self) -> u32 {
        match self {
            Self::Pixels(buffer) => buffer.as_bytes().len() as u32,
            Self::Animation(data) => data.len() as u32,
        }
    }

    fn to_image(&self) -> Image {
        match self {
            Self::Pixels(buffer) => Image::from_rgb8(buffer.clone()),
            Self::Animation(data) => Image::load_from_data(data, Some("webp")).unwrap(),
        }
    }
}

/// Loads images from the server and keeps the latest ones decoded.
pub struct Images {
    runtime: Handle,
    client: reqwest::Client,
    cache: Cache<Key, Picture>,
    listeners: RefCell<HashMap<Key, Vec<Listener>>>,
    waiting: RefCell<Vec<Key>>,
    running: Cell<usize>,
}

impl Images {
    pub fn new(runtime: Handle) -> Rc<Self> {
        Rc::new(Self {
            runtime,
            client: reqwest::Client::new(),
            cache: Cache::builder()
                .max_capacity(CACHE_BYTES)
                .weigher(|_, picture: &Picture| picture.bytes())
                .build(),
            listeners: RefCell::default(),
            waiting: RefCell::default(),
            running: Cell::new(0),
        })
    }

    /// The image if it is there. Otherwise it is requested and `on_loaded` runs later.
    pub fn get(
        self: &Rc<Self>,
        file: &str,
        (width, height): (u32, u32),
        on_loaded: impl FnOnce() + 'static,
    ) -> Image {
        let key = (file.to_string(), width, height);

        if let Some(picture) = self.cache.get(&key) {
            return picture.to_image();
        }

        let mut listeners = self.listeners.borrow_mut();

        if let Some(known) = listeners.get_mut(&key) {
            known.push(Box::new(on_loaded));
        } else {
            listeners.insert(key.clone(), vec![Box::new(on_loaded)]);
            let mut waiting = self.waiting.borrow_mut();
            waiting.push(key);

            if waiting.len() > MAX_WAITING {
                listeners.remove(&waiting.remove(0));
            }
        }

        drop(listeners);
        self.start_next();

        Image::default()
    }

    /// Drops an image that will not be shown again soon.
    pub fn forget(&self, file: &str, (width, height): (u32, u32)) {
        self.cache.invalidate(&(file.to_string(), width, height));
    }

    fn start_next(self: &Rc<Self>) {
        if self.running.get() == MAX_REQUESTS {
            return;
        }

        // the newest first, it is the most likely to be on screen
        let Some(key) = self.waiting.borrow_mut().pop() else {
            return;
        };
        let images = self.clone();
        let task = self.runtime.spawn(load(self.client.clone(), key.clone()));
        self.running.set(self.running.get() + 1);

        slint::spawn_local(async move {
            let picture = task.await.unwrap();
            let listeners = images.listeners.borrow_mut().remove(&key).unwrap();
            images.running.set(images.running.get() - 1);

            if let Ok(picture) = picture {
                images.cache.insert(key, picture);
                listeners.into_iter().for_each(|listener| listener());
            }

            images.start_next();
        })
        .unwrap();
    }
}

async fn load(
    client: reqwest::Client,
    (file, width, height): Key,
) -> Result<Picture, reqwest::Error> {
    let response = client.get(format!("{MEDIA_URL}/{file}")).send().await?;
    let data = response.error_for_status()?.bytes().await?;

    if file.ends_with(".webp") {
        return Ok(Picture::Animation(Arc::new(data.into())));
    }

    Ok(
        tokio::task::spawn_blocking(move || decode(&data, width, height))
            .await
            .unwrap(),
    )
}

fn decode(data: &[u8], width: u32, height: u32) -> Picture {
    let decoded = image::load_from_memory(data).unwrap();
    let fitted = if decoded.width() > width && decoded.height() > height {
        decoded.resize_to_fill(width, height, FilterType::Triangle)
    } else {
        decoded
    };
    let pixels = DynamicImage::into_rgb8(fitted);

    Picture::Pixels(SharedPixelBuffer::clone_from_slice(
        pixels.as_raw(),
        pixels.width(),
        pixels.height(),
    ))
}
