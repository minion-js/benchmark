import { mkdirSync } from 'node:fs';
import path from 'node:path';

import {
    ALBUM_COUNT,
    ALBUM_SIZE,
    CLIP_COUNT,
    fileName,
    LINK_IMAGE_COUNT,
    PERSON_COUNT,
    PHOTO_COUNT,
    PHOTO_SIZES,
    STICKER_COUNT,
} from './data.mjs';
import { runFfmpeg } from './files.mjs';
import { createRandom } from './random.mjs';

const CODE_BITS = 12;
const STICKER_SIZE = 320;
const STICKER_FRAMES = 24;
const SAMPLE_RATE = 48_000;
// each keeps about two threads busy
const ENCODERS = 5;
// with a rate limit x264 is only repeatable on one thread
const X264 = '-c:v libx264 -preset medium -threads 1 -pix_fmt yuv420p -g 60 -bf 2'.split(' ');
const MP4 =
    '-c:a aac -b:a 128k -ar 48000 -ac 2 -movflags +faststart -fflags +bitexact -flags:a +bitexact'.split(
        ' ',
    );

const hue = (degrees, lightness) =>
    [0, 8, 4].map((offset) => {
        const k = (offset + degrees / 30) % 12;

        return 255 * (lightness - 0.45 * Math.max(-1, Math.min(k - 3, 9 - k, 1)) * 0.5);
    });

// 16 cells: white, black, 12 bits from the lowest, parity, white. see chat/spec.md
const codeCells = (value) => {
    const bits = Array.from({ length: CODE_BITS }, (_, bit) => (value >> bit) & 1);

    return [1, 0, ...bits, bits.reduce((sum, bit) => sum + bit) % 2, 1];
};

const drawPicture = ({ width, height, seed, code }) => {
    const random = createRandom(seed);
    const pixels = Buffer.allocUnsafe(width * height * 3);
    const base = random.integer(0, 359);
    const sky = [hue(base, 0.72), hue(base + 40, 0.55)];
    const layers = Array.from({ length: 4 }, (_, index) => {
        const level = height * (0.4 + index * 0.15);
        const waves = Array.from({ length: 5 }, (_, wave) => ({
            size: (height * 0.09) / (wave + 1),
            speed: ((wave + 1) * (2 + random.next() * 4)) / width,
            shift: random.next() * 7,
        }));

        return {
            color: hue(base + 150 + index * 25, 0.5 - index * 0.09),
            tops: Array.from({ length: width }, (_, x) =>
                waves.reduce(
                    (top, { size, speed, shift }) => top + size * Math.sin(x * speed + shift),
                    level,
                ),
            ),
        };
    });
    const sun = {
        x: width * (0.2 + random.next() * 0.6),
        y: height * 0.22,
        radius: height * 0.09,
    };
    let noise = seed | 1;

    for (let y = 0, offset = 0; y < height; y++) {
        const blend = y / height;
        const row = sky[0].map((channel, index) => channel + (sky[1][index] - channel) * blend);

        for (let x = 0; x < width; x++) {
            let color = row;

            if ((x - sun.x) ** 2 + (y - sun.y) ** 2 < sun.radius ** 2) color = [255, 240, 190];
            for (const layer of layers) if (y > layer.tops[x]) color = layer.color;

            noise ^= noise << 13;
            noise ^= noise >>> 17;
            noise ^= noise << 5;
            const grain = (noise & 15) - 8;

            for (let channel = 0; channel < 3; channel++) {
                pixels[offset++] = Math.min(Math.max(color[channel] + grain, 0), 255);
            }
        }
    }

    if (code === undefined) return pixels;

    const cell = Math.round(width / 40);
    const left = cell * 2;
    const top = Math.round(height / 20);

    for (const [index, isWhite] of codeCells(code).entries()) {
        for (let y = top; y < top + cell; y++) {
            const start = (y * width + left + index * cell) * 3;
            pixels.fill(isWhite ? 255 : 0, start, start + cell * 3);
        }
    }

    return pixels;
};

const drawSticker = (sticker, frame) => {
    const pixels = Buffer.alloc(STICKER_SIZE ** 2 * 4);
    const turn = (frame / STICKER_FRAMES) * 2 * Math.PI;
    const color = hue(sticker * 30, 0.6);
    const points = 5 + (sticker % 4);
    const center = STICKER_SIZE / 2;

    for (let y = 0, offset = 0; y < STICKER_SIZE; y++) {
        for (let x = 0; x < STICKER_SIZE; x++, offset += 4) {
            const dx = x - center;
            const dy = y - center - 12 * Math.sin(turn);
            const angle = Math.atan2(dy, dx) + 0.35 * Math.sin(turn);
            const edge = center * (0.68 + 0.16 * Math.cos(points * angle)) - Math.hypot(dx, dy);

            if (edge <= 0) continue;

            const isEye = Math.hypot(Math.abs(dx) - 30, dy + 18) < 11;
            const isMouth = Math.abs(Math.hypot(dx, dy - 8) - 34) < 5 && dy > 22;

            for (let channel = 0; channel < 3; channel++) {
                pixels[offset + channel] =
                    isEye || isMouth ? 30 : color[channel] - (edge < 8 ? 50 : 0);
            }

            pixels[offset + 3] = Math.min(edge, 1) * 255;
        }
    }

    return pixels;
};

const createVoiceSamples = ({ seconds, wave }, index) => {
    const samples = Buffer.allocUnsafe(seconds * SAMPLE_RATE * 2);
    const count = seconds * SAMPLE_RATE;
    let phase = 0;

    for (let i = 0; i < count; i++) {
        const level = wave[Math.floor((i / count) * wave.length)] / 31;
        phase += (2 * Math.PI * (140 + index * 6 + 30 * Math.sin(i / 9000))) / SAMPLE_RATE;
        const tone = Math.sin(phase) + 0.5 * Math.sin(phase * 2) + 0.25 * Math.sin(phase * 5);
        samples.writeInt16LE(Math.round(tone * level * 9000), i * 2);
    }

    return samples;
};

function* pictures({ count, width, height, seed, isCoded, step = 1, first = 0 }) {
    for (let index = first; index < count; index += step) {
        yield drawPicture({
            width,
            height,
            seed: seed + index,
            code: isCoded ? index + 1 : undefined,
        });
    }
}

const encodePictures = async ({ folder, name, quality, ...options }) => {
    const { width, height } = options;
    const raw = `-f rawvideo -pix_fmt rgb24 -s ${width}x${height} -i -`.split(' ');
    const jpeg = `-c:v mjpeg -threads 1 -pix_fmt yuvj420p -q:v ${quality}`.split(' ');
    await runFfmpeg([...raw, ...jpeg, '-bitexact', path.join(folder, name)], pictures(options));
};

const codeFilter = (width, height) => {
    const cell = width / 40;
    const bits = Array.from({ length: CODE_BITS }, (_, bit) => `mod(floor(n/${2 ** bit}),2)`);
    const states = ['1', '0', ...bits, `mod(${bits.join('+')},2)`, '1'];
    const box = (index, color) =>
        `drawbox=x=${cell * (index + 2)}:y=${height / 20}:w=${cell}:h=${cell}:t=fill:color=${color}`;

    return states
        .flatMap((state, index) => [
            box(index, 'black'),
            `${box(index, 'white')}:enable='${state}'`,
        ])
        .join(',');
};

const encodeVideo = async ({ input, output, width, height, seconds, bitrate, filter }) => {
    await runFfmpeg([
        ...'-filter_threads 1 -threads 1'.split(' '),
        ...input,
        '-t',
        `${seconds}`,
        '-vf',
        `${filter},fps=60,${codeFilter(width, height)}`,
        ...X264,
        ...`-b:v ${bitrate} -maxrate ${bitrate} -bufsize ${bitrate} -map_metadata -1`.split(' '),
        ...MP4,
        output,
    ]);
    await runFfmpeg([
        ...['-i', output],
        ...'-frames:v 1 -update 1 -c:v mjpeg -threads 1 -q:v 4 -bitexact'.split(' '),
        output.replace(/mp4$/, 'jpg'),
    ]);
};

// sources: one { input, filter } per clip, then one for the film
export const encodeVideos = async (folder, sources) => {
    const jobs = sources.map((source, index) =>
        index < CLIP_COUNT
            ? {
                  ...source,
                  output: path.join(folder, fileName('video', index, 'mp4')),
                  width: 1280,
                  height: 720,
                  seconds: 10,
                  bitrate: '5M',
              }
            : {
                  ...source,
                  output: path.join(folder, 'video/film.mp4'),
                  width: 1920,
                  height: 1080,
                  seconds: 60,
                  bitrate: '12M',
              },
    );
    const work = async () => {
        while (jobs.length) await encodeVideo(jobs.pop());
    };
    await Promise.all(Array.from({ length: ENCODERS }, work));
};

const createSticker = async (folder, index) => {
    const frames = Array.from({ length: STICKER_FRAMES }, (_, frame) => drawSticker(index, frame));
    const raw = `-f rawvideo -pix_fmt rgba -s ${STICKER_SIZE}x${STICKER_SIZE} -r 24 -i -`.split(
        ' ',
    );
    const webp = '-c:v libwebp_anim -lossless 1 -loop 0 -threads 1 -bitexact'.split(' ');
    const sheet = '-vf tile=6x4 -frames:v 1 -update 1 -threads 1 -bitexact'.split(' ');
    await runFfmpeg(
        [...raw, ...webp, path.join(folder, fileName('stickers', index, 'webp'))],
        frames,
    );
    await runFfmpeg(
        [...raw, ...sheet, path.join(folder, fileName('stickers', index, 'png'))],
        frames,
    );
};

export const createMedia = async (folder, voices) => {
    for (const name of ['avatars', 'photos', 'links', 'album', 'stickers', 'voice', 'video']) {
        mkdirSync(path.join(folder, name), { recursive: true });
    }

    const jobs = [
        {
            name: 'avatars/%03d.jpg',
            count: PERSON_COUNT,
            width: 160,
            height: 160,
            seed: 10_000,
            quality: 4,
        },
        {
            name: 'links/%03d.jpg',
            count: LINK_IMAGE_COUNT,
            width: 480,
            height: 252,
            seed: 20_000,
            quality: 4,
        },
        {
            name: 'album/%03d.jpg',
            count: ALBUM_COUNT,
            ...ALBUM_SIZE,
            seed: 30_000,
            isCoded: true,
            quality: 2,
        },
    ];

    for (const job of jobs) await encodePictures({ folder, ...job });

    for (const [first, size] of PHOTO_SIZES.entries()) {
        const step = PHOTO_SIZES.length;

        for (let index = first; index < PHOTO_COUNT; index += step) {
            await encodePictures({
                folder,
                name: fileName('photos', index, 'jpg'),
                quality: 2,
                count: index + 1,
                first: index,
                seed: 40_000,
                isCoded: true,
                ...size,
            });
        }
    }

    for (let index = 0; index < STICKER_COUNT; index++) await createSticker(folder, index);

    for (const [index, voice] of voices.entries()) {
        await runFfmpeg(
            [
                ...`-f s16le -ar ${SAMPLE_RATE} -ac 1 -i - -c:a aac -b:a 48k`.split(' '),
                ...'-movflags +faststart -fflags +bitexact -flags:a +bitexact'.split(' '),
                path.join(folder, voice.file),
            ],
            [createVoiceSamples(voice, index)],
        );
    }

    const clips = Array.from({ length: CLIP_COUNT }, (_, index) => ({
        input: [
            ...'-f lavfi -i testsrc2=s=1280x720:r=60'.split(' '),
            ...`-f lavfi -i sine=f=${220 + index * 30}:r=48000`.split(' '),
        ],
        filter: `hue=h=${index * 30}`,
    }));
    const film = {
        input: [
            ...'-f lavfi -i testsrc2=s=1920x1080:r=60'.split(' '),
            ...'-f lavfi -i sine=f=330:r=48000'.split(' '),
        ],
        filter: 'null',
    };
    await encodeVideos(folder, [...clips, film]);
};
