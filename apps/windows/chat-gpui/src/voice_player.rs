use std::io::Cursor;

use gpui::{Context, SharedString, Task};
use rodio::{Decoder, DeviceSinkBuilder, MixerDeviceSink, Player};

use crate::{images::download, video_player::IS_SILENT};

struct Sound {
    player: Player,
    // the device is open as long as the message is the current one
    _device: MixerDeviceSink,
}

struct Current {
    index: usize,
    seconds: f32,
    is_paused: bool,
    sound: Option<Sound>,
    _load: Task<()>,
}

#[derive(Default)]
pub struct VoicePlayer {
    current: Option<Current>,
}

fn open(bytes: Vec<u8>) -> Option<Sound> {
    let decoder = Decoder::builder()
        .with_byte_len(bytes.len() as u64)
        .with_data(Cursor::new(bytes))
        .with_hint("m4a")
        .build()
        .ok()?;
    let mut device = DeviceSinkBuilder::open_default_sink().ok()?;
    device.log_on_drop(false);
    let player = Player::connect_new(device.mixer());

    if *IS_SILENT {
        player.set_volume(0.);
    }

    player.append(decoder);

    Some(Sound {
        player,
        _device: device,
    })
}

impl VoicePlayer {
    pub fn toggle(
        &mut self,
        index: usize,
        file: SharedString,
        seconds: f32,
        cx: &mut Context<Self>,
    ) {
        cx.notify();

        if self.fraction(index).is_some() {
            let current = self.current.as_mut().unwrap();
            current.is_paused = !current.is_paused;

            if let Some(sound) = &current.sound {
                if current.is_paused {
                    sound.player.pause();
                } else {
                    sound.player.play();
                }
            }

            return;
        }

        let load = cx.spawn(async move |this, cx| {
            let Some(bytes) = cx.background_executor().spawn(download(file)).await else {
                return;
            };

            this.update(cx, |this, cx| {
                let current = this.current.as_mut().unwrap();
                current.sound = open(bytes);

                if current.is_paused
                    && let Some(sound) = &current.sound
                {
                    sound.player.pause();
                }

                cx.notify();
            })
            .ok();
        });
        self.current = Some(Current {
            index,
            seconds,
            is_paused: false,
            sound: None,
            _load: load,
        });
    }

    // the played part, nothing for a message that is not the current one or at its end
    pub fn fraction(&self, index: usize) -> Option<f32> {
        let current = self.current.as_ref().filter(|it| it.index == index)?;

        match &current.sound {
            Some(sound) if sound.player.empty() => None,
            Some(sound) => Some((sound.player.get_pos().as_secs_f32() / current.seconds).min(1.)),
            None => Some(0.),
        }
    }

    pub fn is_playing(&self, index: usize) -> bool {
        self.fraction(index).is_some() && !self.current.as_ref().unwrap().is_paused
    }
}
