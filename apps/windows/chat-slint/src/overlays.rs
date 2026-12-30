//! The video that plays, in the list or in full screen, and the photo viewer.

use std::{
    cell::{Cell, RefCell},
    rc::{Rc, Weak},
};

use slint::{ComponentHandle, Global, Image, Model, ModelRc, VecModel};

use crate::{
    App, Media, Place, ViewerPhoto,
    data::{Content, Photo, Video},
    images::{Images, MEDIA_URL},
    messages::MessageRows,
    time::format_duration,
    video::VideoPlayer,
    window::place_on_screen,
};

const START_VOLUME: f32 = 0.5;
const VIEWER_PLACES: usize = 3;

struct Playing {
    row: usize,
    video: Video,
    player: VideoPlayer,
    /// Tells its frames from those of the player before it.
    number: u32,
    position: Cell<f64>,
    is_paused: Cell<bool>,
}

/// At most one video plays. It keeps its player between the list and full screen.
pub struct Videos {
    app: slint::Weak<App>,
    rows: Rc<MessageRows>,
    playing: RefCell<Option<Playing>>,
    number: Cell<u32>,
    volume: Cell<f32>,
    is_muted: Cell<bool>,
    this: Weak<Self>,
}

impl Videos {
    pub fn new(app: slint::Weak<App>, rows: Rc<MessageRows>) -> Rc<Self> {
        Rc::new_cyclic(|this| Self {
            app,
            rows,
            playing: RefCell::default(),
            number: Cell::new(0),
            volume: Cell::new(START_VOLUME),
            is_muted: Cell::new(false),
            this: this.clone(),
        })
    }

    /// Plays the video of this row and stops the one before.
    pub fn play(&self, row: Option<usize>) {
        if self.playing.borrow().as_ref().map(|playing| playing.row) == row {
            return;
        }

        self.stop();

        let Some(row) = row else { return };
        let Content::Video { video } = self.rows.messages()[row].content.clone() else {
            return;
        };
        let app = self.app.unwrap();
        let number = self.number.get() + 1;
        let position = self.rows.video_position(row);
        let handler = slint::Weak::clone(&self.app);
        self.number.set(number);
        // the poster, or the last frame, stays until the first frame is there
        Media::get(&app).set_video_frame(Image::default());
        Media::get(&app).set_video_row(row as i32);

        let player = VideoPlayer::open(
            format!("{MEDIA_URL}/{}", video.file),
            position,
            self.rows.media_pixels(video.width, video.height),
            move |frame, position| {
                let _ = handler.upgrade_in_event_loop(move |app| {
                    app.invoke_video_frame(number as i32, Image::from_rgb8(frame), position as f32);
                });
            },
        );
        *self.playing.borrow_mut() = Some(Playing {
            row,
            video,
            player,
            number,
            position: Cell::new(position),
            is_paused: Cell::new(false),
        });
    }

    fn stop(&self) {
        let Some(playing) = self.playing.take() else {
            return;
        };
        let app = self.app.unwrap();
        let frame = Media::get(&app).get_video_frame();

        if frame.size().width > 0 {
            self.rows
                .keep_frame(playing.row, frame, playing.position.get());
        }

        Media::get(&app).set_video_row(-1);
    }

    pub fn show_frame(&self, number: i32, frame: Image, position: f32) {
        let playing = self.playing.borrow();
        let Some(playing) = playing
            .as_ref()
            .filter(|playing| playing.number == number as u32)
        else {
            return;
        };
        let app = self.app.unwrap();
        playing.position.set(position.into());
        Media::get(&app).set_video_frame(frame);

        if app.get_video_open() {
            self.show_position(&app, playing);
        }
    }

    fn show_position(&self, app: &App, playing: &Playing) {
        let position = playing.position.get();
        app.set_video_position(position as f32);
        app.set_video_position_text(format_duration(position).into());
    }

    pub fn open(&self, row: usize, place: Place) {
        self.play(Some(row));

        let playing = self.playing.borrow();
        let playing = playing.as_ref().unwrap();
        let app = self.app.unwrap();
        let media = Media::get(&app);
        media.set_opened_row(row as i32);

        if media.get_video_frame().size().width == 0 {
            media.set_video_frame(self.rows.row_data(row).unwrap().media);
        }

        let window = app.window();
        let (offset, screen) = place_on_screen(window);
        app.set_video_place(Place {
            x: place.x + offset.x,
            y: place.y + offset.y,
            ..place
        });

        let ratio = playing.video.width as f32 / playing.video.height as f32;
        let width = (screen.width as f32).min(screen.height as f32 * ratio);
        playing.player.resize(width as u32, (width / ratio) as u32);
        playing.player.set_volume(Some(START_VOLUME));
        self.volume.set(START_VOLUME);
        self.is_muted.set(false);
        app.set_video_ratio(ratio);
        app.set_video_duration(playing.video.seconds as f32);
        app.set_video_duration_text(format_duration(playing.video.seconds).into());
        app.set_video_paused(false);
        self.show_volume(&app);
        self.show_position(&app, playing);
        window.set_fullscreen(true);
        app.set_video_open(true);
    }

    fn show_volume(&self, app: &App) {
        app.set_video_volume(self.volume.get());
        app.set_video_muted(self.is_muted.get());
    }

    fn change_volume(&self) {
        let volume = if self.is_muted.get() {
            0.
        } else {
            self.volume.get()
        };

        if let Some(playing) = self.playing.borrow().as_ref() {
            playing.player.set_volume(Some(volume));
        }

        self.show_volume(&self.app.unwrap());
    }

    pub fn set_volume(&self, volume: f32) {
        self.volume.set(volume);
        self.change_volume();
    }

    pub fn toggle_mute(&self) {
        self.is_muted.set(!self.is_muted.get());
        self.change_volume();
    }

    pub fn toggle_pause(&self) {
        let playing = self.playing.borrow();
        let playing = playing.as_ref().unwrap();
        let is_paused = !playing.is_paused.get();
        playing.is_paused.set(is_paused);

        if is_paused {
            playing.player.pause();
        } else {
            playing.player.play();
        }

        self.app.unwrap().set_video_paused(is_paused);
    }

    pub fn seek(&self, position: f64) {
        let playing = self.playing.borrow();
        let playing = playing.as_ref().unwrap();
        let position = position.clamp(0., playing.video.seconds - 0.1);
        playing.position.set(position);
        playing.player.seek(position);
        self.show_position(&self.app.unwrap(), playing);
    }

    pub fn skip(&self, seconds: f64) {
        let position = self.playing.borrow().as_ref().unwrap().position.get();
        self.seek(position + seconds);
    }

    pub fn mute(&self) {
        self.playing
            .borrow()
            .as_ref()
            .unwrap()
            .player
            .set_volume(None);
    }

    /// Back in the list. The video goes on, also when it was paused.
    pub fn close(&self) {
        let playing = self.playing.borrow();
        let playing = playing.as_ref().unwrap();
        let app = self.app.unwrap();
        let (width, height) = self
            .rows
            .media_pixels(playing.video.width, playing.video.height);
        playing.player.resize(width, height);

        if playing.is_paused.replace(false) {
            playing.player.play();
        }

        app.window().set_fullscreen(false);

        // the window keeps its picture until it has its old size
        let this = self.this.clone();
        slint::Timer::single_shot(std::time::Duration::from_millis(1), move || {
            if let Some(this) = this.upgrade() {
                this.app.unwrap().set_video_open(false);
            }
        });
    }
}

/// The photos of a chat, three at a time.
pub struct Viewer {
    app: slint::Weak<App>,
    images: Rc<Images>,
    /// Row and photo.
    photos: Vec<(usize, Photo)>,
    places: Rc<VecModel<ViewerPhoto>>,
    index: Cell<usize>,
    /// Pixels of the window, or more for a photo that was zoomed.
    size: (u32, u32),
    this: Weak<Self>,
}

impl Viewer {
    pub fn open(
        app: slint::Weak<App>,
        images: Rc<Images>,
        rows: &MessageRows,
        row: usize,
        source: Place,
    ) -> Rc<Self> {
        let photos: Vec<_> = rows
            .messages()
            .iter()
            .enumerate()
            .filter_map(|(row, message)| match &message.content {
                Content::Photo { photo } => Some((row, photo.clone())),
                _ => None,
            })
            .collect();
        let index = photos.iter().position(|(other, _)| *other == row).unwrap();
        let window = app.unwrap();
        let size = window.window().size();
        let empty = ViewerPhoto {
            index: -1,
            ratio: 1.,
            ..Default::default()
        };
        let viewer = Rc::new_cyclic(|this| Self {
            app,
            images,
            photos,
            places: Rc::new(VecModel::from(vec![empty; VIEWER_PLACES])),
            index: Cell::new(index),
            size: (size.width, size.height),
            this: this.clone(),
        });
        window.set_photo_source(source);
        window.set_photos(ModelRc::from(viewer.places.clone()));
        window.set_photo_count(viewer.photos.len() as i32);
        // the smaller picture of the list is there at once
        viewer.show_place(index, rows.row_data(row).unwrap().media);
        viewer.show(index);
        window.set_photo_open(true);

        viewer
    }

    fn fitted(&self, photo: &Photo) -> (u32, u32) {
        let (width, height) = (photo.width as f32, photo.height as f32);
        let scale = (self.size.0 as f32 / width)
            .min(self.size.1 as f32 / height)
            .min(1.);

        (
            (width * scale).ceil() as u32,
            (height * scale).ceil() as u32,
        )
    }

    fn show_place(&self, index: usize, image: Image) {
        let photo = &self.photos[index].1;
        self.places.set_row_data(
            index % VIEWER_PLACES,
            ViewerPhoto {
                index: index as i32,
                image,
                ratio: photo.width as f32 / photo.height as f32,
            },
        );
    }

    fn load(&self, index: usize, size: (u32, u32)) {
        let this = self.this.clone();
        let image = self.images.get(&self.photos[index].1.file, size, move || {
            if let Some(this) = this.upgrade()
                && this.index.get().abs_diff(index) <= 1
            {
                this.load(index, size);
            }
        });
        let is_here = self.places.row_data(index % VIEWER_PLACES).unwrap().index == index as i32;

        // what is shown stays until the larger one is there
        if image.size().width > 0 || !is_here {
            self.show_place(index, image);
        }
    }

    pub fn show(&self, index: usize) {
        let before = self.index.replace(index);
        self.app.unwrap().set_photo_index(index as i32);

        for near in [Some(index), index.checked_sub(1), Some(index + 1)]
            .into_iter()
            .flatten()
        {
            if near >= self.photos.len() {
                continue;
            }

            let is_here = self.places.row_data(near % VIEWER_PLACES).unwrap().index == near as i32;

            // a neighbour keeps its picture, unless it was zoomed
            if !is_here || near == before {
                self.load(near, self.fitted(&self.photos[near].1));
            }
        }

        for (far, (_, photo)) in self.photos.iter().enumerate() {
            if far.abs_diff(index) == 2 || (far == before && far != index) {
                self.images.forget(&photo.file, (photo.width, photo.height));
            }

            if far.abs_diff(index) == 2 {
                self.images.forget(&photo.file, self.fitted(photo));
            }
        }
    }

    /// Loads all pixels of the file.
    pub fn enlarge(&self) {
        let index = self.index.get();
        let photo = &self.photos[index].1;
        let shown = self
            .places
            .row_data(index % VIEWER_PLACES)
            .unwrap()
            .image
            .size();

        if shown.width < photo.width {
            self.load(index, (photo.width, photo.height));
        }
    }

    pub fn row(&self) -> usize {
        self.photos[self.index.get()].0
    }

    pub fn forget(&self) {
        for (_, photo) in &self.photos {
            self.images.forget(&photo.file, self.fitted(photo));
            self.images.forget(&photo.file, (photo.width, photo.height));
        }
    }
}
