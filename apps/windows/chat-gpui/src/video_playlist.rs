use std::{cell::Cell, collections::HashMap, rc::Rc, sync::Arc, time::Duration};

use gpui::{Bounds, Context, Pixels, RenderImage, SharedString, Task, Window};

use crate::{data::Video, video_player::VideoPlayer};

const REST_TIME: Duration = Duration::from_millis(100);
const MINIMUM_VISIBLE: f32 = 0.6;

struct Place {
    file: SharedString,
    bounds: Bounds<Pixels>,
}

// decides which video of the list plays
pub struct VideoPlaylist {
    area: Rc<Cell<Bounds<Pixels>>>,
    places: HashMap<usize, Place>,
    last_places: HashMap<usize, Bounds<Pixels>>,
    players: HashMap<usize, Rc<VideoPlayer>>,
    positions: HashMap<usize, f64>,
    playing: Option<usize>,
    // opened by the user, so it goes on while it is visible
    opened: Option<usize>,
    is_full_screen: bool,
    is_covered: bool,
    is_hidden: bool,
    _rest: Option<Task<()>>,
}

impl VideoPlaylist {
    pub fn new(area: Rc<Cell<Bounds<Pixels>>>, cx: &mut Context<Self>) -> Self {
        cx.on_release(|this, cx| {
            for player in this.players.values() {
                player.release(cx);
            }
        })
        .detach();

        Self {
            area,
            places: HashMap::new(),
            last_places: HashMap::new(),
            players: HashMap::new(),
            positions: HashMap::new(),
            playing: None,
            opened: None,
            is_full_screen: false,
            is_covered: false,
            is_hidden: false,
            _rest: None,
        }
    }

    pub fn frame(&self, index: usize) -> Option<Arc<RenderImage>> {
        self.players.get(&index)?.frame()
    }

    pub fn set_covered(&mut self, is_covered: bool, cx: &mut Context<Self>) {
        self.is_covered = is_covered;
        self.update_stopped(cx);
    }

    pub fn set_hidden(&mut self, is_hidden: bool, cx: &mut Context<Self>) {
        self.is_hidden = is_hidden;
        self.update_stopped(cx);
    }

    fn update_stopped(&mut self, cx: &mut Context<Self>) {
        if self.is_full_screen {
            return;
        }

        if self.is_covered || self.is_hidden {
            self.play(None);
        } else {
            self.wait_for_rest(cx);
        }
    }

    pub fn open(&mut self, index: usize, video: &Video) -> (Rc<VideoPlayer>, Bounds<Pixels>) {
        self.play(Some((index, video.file.clone())));
        self.opened = Some(index);
        self.is_full_screen = true;

        (self.players[&index].clone(), self.places[&index].bounds)
    }

    pub fn leave_full_screen(&mut self) {
        self.is_full_screen = false;
    }

    pub fn start_layout(&mut self) {
        self.last_places = self
            .places
            .drain()
            .map(|(index, place)| (index, place.bounds))
            .collect();
    }

    // called for every video that is drawn
    pub fn place(
        &mut self,
        index: usize,
        video: &Video,
        bounds: Bounds<Pixels>,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Option<Arc<RenderImage>> {
        self.places.insert(
            index,
            Place {
                file: video.file.clone(),
                bounds,
            },
        );

        let player = self.players.get(&index)?;

        if self.playing == Some(index) {
            let scale = window.scale_factor();
            player.update(
                (f32::from(bounds.size.width) * scale).round() as u32,
                (f32::from(bounds.size.height) * scale).round() as u32,
                cx,
            );
            window.request_animation_frame();
        }

        player.frame()
    }

    pub fn finish_layout(&mut self, cx: &mut Context<Self>) {
        let removed: Vec<_> = self
            .players
            .keys()
            .copied()
            .filter(|index| !self.places.contains_key(index))
            .collect();

        for index in removed {
            let player = self.players.remove(&index).unwrap();
            self.positions.insert(index, player.position());
            player.release(cx);

            if self.playing == Some(index) {
                self.playing = None;
            }
        }

        if self
            .opened
            .is_some_and(|index| self.distance(index).is_none())
        {
            self.opened = None;
        }

        if self
            .playing
            .is_some_and(|index| self.distance(index).is_none())
        {
            self.play(None);
        }

        let has_moved = self.places.len() != self.last_places.len()
            || self
                .places
                .iter()
                .any(|(index, place)| self.last_places.get(index) != Some(&place.bounds));

        if has_moved {
            self.wait_for_rest(cx);
        }
    }

    fn wait_for_rest(&mut self, cx: &mut Context<Self>) {
        self._rest = Some(cx.spawn(async move |this, cx| {
            cx.background_executor().timer(REST_TIME).await;
            this.update(cx, Self::choose).ok();
        }));
    }

    // from the centre of the area, nothing for a video that is not visible enough
    fn distance(&self, index: usize) -> Option<f32> {
        let bounds = self.places.get(&index)?.bounds;
        let area = self.area.get();
        let visible = bounds.intersect(&area).size.height;

        (visible >= bounds.size.height * MINIMUM_VISIBLE)
            .then(|| f32::from(bounds.center().y - area.center().y).abs())
    }

    fn choose(&mut self, cx: &mut Context<Self>) {
        if self.is_full_screen || self.is_covered || self.is_hidden {
            return;
        }

        let nearest = || {
            self.places
                .keys()
                .filter_map(|&index| Some((index, self.distance(index)?)))
                .min_by(|a, b| a.1.total_cmp(&b.1))
                .map(|(index, _)| index)
        };
        let chosen = self
            .opened
            .or_else(nearest)
            .map(|index| (index, self.places[&index].file.clone()));
        self.play(chosen);
        cx.notify();
    }

    fn play(&mut self, chosen: Option<(usize, SharedString)>) {
        let index = chosen.as_ref().map(|(index, _)| *index);

        if index == self.playing {
            return;
        }

        if let Some(player) = self.playing.and_then(|index| self.players.get(&index)) {
            player.set_playing(false);
        }

        self.playing = index;

        if let Some((index, file)) = chosen {
            let start = self.positions.get(&index).copied().unwrap_or(0.);
            let player = self
                .players
                .entry(index)
                .or_insert_with(|| Rc::new(VideoPlayer::new(&file, start).unwrap()));
            player.set_playing(true);
        }
    }
}
