use std::{num::NonZero, time::Duration};

use ffmpeg_next::{
    self as ffmpeg, ChannelLayout, Packet, Rational, Stream, codec, decoder, format,
    format::{Sample, sample},
    frame, media,
    software::resampling,
};
use rodio::{
    DeviceSinkBuilder, MixerDeviceSink, Player, buffer::SamplesBuffer, source::EmptyCallback,
};

pub const RATE: NonZero<u32> = NonZero::new(48_000).unwrap();
pub const CHANNELS: NonZero<u16> = NonZero::new(2).unwrap();

/// The driver sets this for every run that must not make a sound.
pub fn is_silent() -> bool {
    std::env::var_os("BENCH_SILENT").is_some()
}

/// Opens the default output device. It is closed again when this is dropped.
pub fn open_output() -> MixerDeviceSink {
    let mut output = DeviceSinkBuilder::open_default_sink().unwrap();
    output.log_on_drop(false);

    output
}

/// Turns packets of a sound track into samples for rodio.
pub struct SoundDecoder {
    decoder: decoder::Audio,
    resampler: resampling::Context,
    pub time_base: Rational,
}

impl SoundDecoder {
    pub fn new(stream: &Stream) -> Result<Self, ffmpeg::Error> {
        let decoder = codec::Context::from_parameters(stream.parameters())?
            .decoder()
            .audio()?;
        let resampler = resampling::Context::get(
            decoder.format(),
            decoder.channel_layout(),
            decoder.rate(),
            Sample::F32(sample::Type::Packed),
            ChannelLayout::STEREO,
            RATE.get(),
        )?;

        Ok(Self {
            decoder,
            resampler,
            time_base: stream.time_base(),
        })
    }

    pub fn decode(&mut self, packet: &Packet) -> Vec<f32> {
        let mut samples = Vec::new();
        let mut decoded = frame::Audio::empty();
        let _ = self.decoder.send_packet(packet);

        while self.decoder.receive_frame(&mut decoded).is_ok() {
            let mut resampled = frame::Audio::empty();

            if self.resampler.run(&decoded, &mut resampled).is_ok() {
                let count = resampled.samples() * usize::from(CHANNELS.get());
                samples.extend(
                    resampled.data(0)[..count * size_of::<f32>()]
                        .chunks_exact(size_of::<f32>())
                        .map(|bytes| f32::from_ne_bytes(bytes.try_into().unwrap())),
                );
            }
        }

        samples
    }

    pub fn flush(&mut self) {
        self.decoder.flush();
    }
}

/// Loads and decodes a whole voice message.
pub fn load_voice(url: &str) -> Result<Vec<f32>, ffmpeg::Error> {
    let mut input = format::input(url)?;
    let stream = input
        .streams()
        .best(media::Type::Audio)
        .ok_or(ffmpeg::Error::StreamNotFound)?;
    let index = stream.index();
    let mut decoder = SoundDecoder::new(&stream)?;

    Ok(input
        .packets()
        .filter(|(stream, _)| stream.index() == index)
        .flat_map(|(_, packet)| decoder.decode(&packet))
        .collect())
}

/// One voice message that plays or is paused.
pub struct VoicePlayer {
    player: Player,
    _output: MixerDeviceSink,
}

impl VoicePlayer {
    pub fn start(samples: Vec<f32>, on_end: impl Fn() + Send + 'static) -> Self {
        let output = open_output();
        let player = Player::connect_new(output.mixer());

        if is_silent() {
            player.set_volume(0.);
        }

        player.append(SamplesBuffer::new(CHANNELS, RATE, samples));
        player.append(EmptyCallback::new(Box::new(on_end)));

        Self {
            player,
            _output: output,
        }
    }

    pub fn set_paused(&self, is_paused: bool) {
        if is_paused {
            self.player.pause();
        } else {
            self.player.play();
        }
    }

    pub fn position(&self) -> Duration {
        self.player.get_pos()
    }
}
