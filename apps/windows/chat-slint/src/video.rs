//! Follows the ffmpeg example of Slint: one thread reads packets, one decodes and shows frames.

use std::{
    collections::VecDeque,
    sync::mpsc::{Receiver, RecvTimeoutError, Sender, SyncSender, channel, sync_channel},
    thread,
    time::{Duration, Instant},
};

use ffmpeg_next::{
    self as ffmpeg, Packet, Rational, codec, decoder, format, format::Pixel, frame, media,
    software::scaling,
};
use rodio::{MixerDeviceSink, Player, buffer::SamplesBuffer, source::Zero};
use slint::{Rgb8Pixel, SharedPixelBuffer};

use crate::sound::{CHANNELS, RATE, SoundDecoder, is_silent, open_output};

const WAITING_PACKETS: usize = 128;
const PACKET_WAIT: Duration = Duration::from_millis(5);
const SOUND_AHEAD: f64 = 0.4;

pub type Frame = SharedPixelBuffer<Rgb8Pixel>;

enum Command {
    Play,
    Pause,
    Seek(f64),
    /// Size of the frames in pixels.
    Resize(u32, u32),
    /// `None` closes the sound.
    Volume(Option<f32>),
}

/// Packets of one position. A seek starts a new run and leaves the old packets behind.
enum Item {
    /// The packet and the time to add for the loops before it.
    Packet(Packet, f64),
    End,
}

struct Tagged {
    run: u32,
    item: Item,
}

pub struct VideoPlayer {
    commands: Sender<Command>,
}

impl VideoPlayer {
    /// Starts at once. `on_frame` gets every frame when it is due, with its position in seconds.
    pub fn open(
        url: String,
        position: f64,
        (width, height): (u32, u32),
        on_frame: impl Fn(Frame, f64) + Send + 'static,
    ) -> Self {
        let (commands, receiver) = channel();

        thread::spawn(move || {
            if let Ok(mut playback) = Playback::open(url, position, (width, height), receiver) {
                playback.run(on_frame);
            }
        });

        Self { commands }
    }

    // a send only fails after a file that could not be opened

    pub fn play(&self) {
        let _ = self.commands.send(Command::Play);
    }

    pub fn pause(&self) {
        let _ = self.commands.send(Command::Pause);
    }

    pub fn seek(&self, position: f64) {
        let _ = self.commands.send(Command::Seek(position));
    }

    pub fn resize(&self, width: u32, height: u32) {
        let _ = self.commands.send(Command::Resize(width, height));
    }

    pub fn set_volume(&self, volume: Option<f32>) {
        let _ = self.commands.send(Command::Volume(volume));
    }
}

fn seconds(time: i64, base: Rational) -> f64 {
    time as f64 * f64::from(base)
}

struct Seek {
    run: u32,
    position: f64,
}

/// Reads the file in a loop until the playback is gone.
fn read_packets(
    mut input: format::context::Input,
    (video_index, video): (usize, SyncSender<Tagged>),
    (sound_index, sound): (Option<usize>, SyncSender<Tagged>),
    seeks: Receiver<Seek>,
) {
    let duration = seconds(input.duration(), ffmpeg::rescale::TIME_BASE);
    let mut run = 0;
    let mut offset = 0.;

    loop {
        if let Some(seek) = seeks.try_iter().last() {
            let time = (seek.position / f64::from(ffmpeg::rescale::TIME_BASE)) as i64;
            input.seek(time, ..time).unwrap();
            run = seek.run;
            offset = 0.;
        }

        let mut packet = Packet::empty();

        let is_sent = match packet.read(&mut input) {
            Ok(()) if packet.stream() == video_index => video.send(Tagged {
                run,
                item: Item::Packet(packet, offset),
            }),
            Ok(()) if Some(packet.stream()) == sound_index => sound.send(Tagged {
                run,
                item: Item::Packet(packet, offset),
            }),
            Ok(()) => Ok(()),
            Err(_) => {
                input.seek(0, ..).unwrap();
                offset += duration;
                video.send(Tagged {
                    run,
                    item: Item::End,
                })
            }
        };

        if is_sent.is_err() {
            return;
        }
    }
}

/// The sound of the video. It only exists in full screen.
struct Sound {
    player: Player,
    _output: MixerDeviceSink,
    /// Time in the video up to which samples were handed over.
    end: Option<f64>,
}

struct Playback {
    commands: Receiver<Command>,
    seeks: Sender<Seek>,
    video_packets: Receiver<Tagged>,
    sound_packets: Receiver<Tagged>,
    waiting_sound: VecDeque<(Packet, f64)>,
    video: decoder::Video,
    video_base: Rational,
    sound: Option<SoundDecoder>,
    output: Option<Sound>,
    scaler: Option<scaling::Context>,
    size: (u32, u32),
    duration: f64,
    run: u32,
    is_playing: bool,
    /// When the time 0 of the video was, or would have been.
    start: Option<Instant>,
    /// A seek shows its frame also while the video is paused.
    needs_frame: bool,
    /// Frames before this one are only decoded.
    wanted: f64,
}

impl Playback {
    fn open(
        url: String,
        position: f64,
        size: (u32, u32),
        commands: Receiver<Command>,
    ) -> Result<Self, ffmpeg::Error> {
        let input = format::input(&url)?;
        let duration = seconds(input.duration(), ffmpeg::rescale::TIME_BASE);
        let stream = input
            .streams()
            .best(media::Type::Video)
            .ok_or(ffmpeg::Error::StreamNotFound)?;
        let video_index = stream.index();
        let video_base = stream.time_base();
        let mut context = codec::Context::from_parameters(stream.parameters())?;
        context.set_threading(codec::threading::Config::kind(
            codec::threading::Type::Frame,
        ));
        let video = context.decoder().video()?;
        let sound_stream = input.streams().best(media::Type::Audio);
        let sound_index = sound_stream.as_ref().map(|stream| stream.index());
        let sound = sound_stream
            .map(|stream| SoundDecoder::new(&stream))
            .transpose()?;
        let (video_sender, video_packets) = sync_channel(WAITING_PACKETS);
        let (sound_sender, sound_packets) = sync_channel(WAITING_PACKETS);
        let (seeks, seek_receiver) = channel();

        if position > 0. {
            seeks.send(Seek { run: 0, position }).unwrap();
        }

        thread::spawn(move || {
            read_packets(
                input,
                (video_index, video_sender),
                (sound_index, sound_sender),
                seek_receiver,
            )
        });

        Ok(Self {
            commands,
            seeks,
            video_packets,
            sound_packets,
            waiting_sound: VecDeque::new(),
            video,
            video_base,
            sound,
            output: None,
            scaler: None,
            size,
            duration,
            run: 0,
            is_playing: true,
            start: None,
            needs_frame: true,
            wanted: position,
        })
    }

    fn run(&mut self, on_frame: impl Fn(Frame, f64)) {
        let mut offset = 0.;

        // ends when the player is dropped
        while self.handle_commands(None) {
            let Tagged { run, item } = match self.video_packets.recv_timeout(PACKET_WAIT) {
                Ok(tagged) => tagged,
                // the reader can wait for room for the sound
                Err(RecvTimeoutError::Timeout) => {
                    self.play_sound();
                    continue;
                }
                Err(RecvTimeoutError::Disconnected) => return,
            };

            if run != self.run {
                continue;
            }

            let is_end = matches!(item, Item::End);

            match item {
                Item::Packet(packet, packet_offset) => {
                    offset = packet_offset;
                    let _ = self.video.send_packet(&packet);
                }
                Item::End => {
                    let _ = self.video.send_eof();
                }
            }

            let mut decoded = frame::Video::empty();

            while run == self.run && self.video.receive_frame(&mut decoded).is_ok() {
                let time = seconds(decoded.timestamp().unwrap_or(0), self.video_base) + offset;

                if time < self.wanted - 0.001 {
                    continue;
                }

                if !self.wait_until(time) {
                    return;
                }

                if run == self.run {
                    self.needs_frame = false;
                    on_frame(self.scale(&decoded), time % self.duration);
                }
            }

            if is_end && run == self.run {
                self.video.flush();
            }
        }
    }

    /// Waits until a frame is due and handles commands until then. False when the player is gone.
    fn wait_until(&mut self, time: f64) -> bool {
        let run = self.run;

        loop {
            // the first frame after a start or a seek sets the clock
            let start = *self
                .start
                .get_or_insert_with(|| Instant::now() - Duration::from_secs_f64(time));
            self.play_sound();
            let due = start + Duration::from_secs_f64(time);
            let rest = due.saturating_duration_since(Instant::now());

            if rest.is_zero() {
                return true;
            }

            if !self.handle_commands(Some(rest)) {
                return false;
            }

            if run != self.run {
                return true;
            }
        }
    }

    /// Handles what is there, waits for up to `rest`, and as long as the video is paused.
    fn handle_commands(&mut self, rest: Option<Duration>) -> bool {
        let deadline = Instant::now() + rest.unwrap_or_default();

        loop {
            let command = if self.is_playing || self.needs_frame {
                match self
                    .commands
                    .recv_timeout(deadline.saturating_duration_since(Instant::now()))
                {
                    Ok(command) => command,
                    Err(RecvTimeoutError::Timeout) => return true,
                    Err(RecvTimeoutError::Disconnected) => return false,
                }
            } else {
                let Ok(command) = self.commands.recv() else {
                    return false;
                };
                command
            };
            let seeks = matches!(command, Command::Seek(_));
            let was_paused = !self.is_playing;
            self.handle(command);

            if seeks || (was_paused && self.is_playing) {
                return true;
            }
        }
    }

    fn handle(&mut self, command: Command) {
        match command {
            Command::Play => {
                self.is_playing = true;
                self.start = None;
                self.output.iter().for_each(|sound| sound.player.play());
            }
            Command::Pause => {
                self.is_playing = false;
                self.output.iter().for_each(|sound| sound.player.pause());
            }
            Command::Seek(position) => {
                self.run += 1;
                self.wanted = position;
                self.needs_frame = true;
                self.start = None;
                self.video.flush();
                self.waiting_sound.clear();

                if let Some(decoder) = &mut self.sound {
                    decoder.flush();
                }

                if let Some(sound) = &mut self.output {
                    sound.player.clear();
                    sound.end = None;

                    if self.is_playing {
                        sound.player.play();
                    }
                }

                let _ = self.seeks.send(Seek {
                    run: self.run,
                    position,
                });
            }
            Command::Resize(width, height) => {
                self.size = (width, height);
                self.scaler = None;
            }
            Command::Volume(None) => self.output = None,
            Command::Volume(Some(volume)) => {
                let is_playing = self.is_playing;
                let sound = self.output.get_or_insert_with(|| {
                    let output = open_output();
                    let player = Player::connect_new(output.mixer());

                    if !is_playing {
                        player.pause();
                    }

                    Sound {
                        player,
                        _output: output,
                        end: None,
                    }
                });
                sound
                    .player
                    .set_volume(if is_silent() { 0. } else { volume });
            }
        }
    }

    /// Hands over the samples of the next moments, or drops them while nobody listens.
    fn play_sound(&mut self) {
        let Some(decoder) = &mut self.sound else {
            return;
        };
        self.waiting_sound
            .extend(
                self.sound_packets
                    .try_iter()
                    .filter_map(|tagged| match tagged.item {
                        Item::Packet(packet, offset) if tagged.run == self.run => {
                            Some((packet, offset))
                        }
                        _ => None,
                    }),
            );

        let Some(start) = self.start else { return };
        let now = start.elapsed().as_secs_f64();

        while let Some((packet, offset)) = self.waiting_sound.front() {
            let time = seconds(packet.pts().unwrap_or(0), decoder.time_base) + offset;

            if time > now + SOUND_AHEAD {
                return;
            }

            let (packet, _) = self.waiting_sound.pop_front().unwrap();
            let Some(output) = &mut self.output else {
                continue;
            };

            // the sound that is already over when it is switched on
            if output.end.is_none() && time < now {
                continue;
            }

            if output.end.is_none() {
                let samples = ((time - now) * f64::from(RATE.get())) as usize;
                output.player.append(Zero::new_samples(
                    CHANNELS,
                    RATE,
                    samples * usize::from(CHANNELS.get()),
                ));
            }

            output.end = Some(time);
            output
                .player
                .append(SamplesBuffer::new(CHANNELS, RATE, decoder.decode(&packet)));
        }
    }

    fn scale(&mut self, decoded: &frame::Video) -> Frame {
        let (width, height) = self.size;
        let scaler = self.scaler.get_or_insert_with(|| {
            scaling::Context::get(
                decoded.format(),
                decoded.width(),
                decoded.height(),
                Pixel::RGB24,
                width,
                height,
                scaling::Flags::BILINEAR,
            )
            .unwrap()
        });
        let mut scaled = frame::Video::empty();
        scaler.run(decoded, &mut scaled).unwrap();

        // rows of ffmpeg can be longer than the picture
        let mut buffer = Frame::new(width, height);
        let row_bytes = width as usize * 3;
        let rows = scaled.data(0).chunks(scaled.stride(0));

        for (target, row) in buffer
            .make_mut_bytes()
            .chunks_exact_mut(row_bytes)
            .zip(rows)
        {
            target.copy_from_slice(&row[..row_bytes]);
        }

        buffer
    }
}
