// Usage: node scripts/chat/check.mjs [folder] [folder of a second run]
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createData } from './data.mjs';
import { BYTES_PER_SECOND, LATENCY_MS, STREAM_RATE } from './server.mjs';

const CHECK_PORT = 8788;
const STREAM_SECONDS = 5;
const folder = path.resolve(process.argv[2] ?? 'chat/data');
const secondFolder = process.argv[3];
const base = `http://127.0.0.1:${CHECK_PORT}`;
const read = (name) => readFileSync(path.join(folder, name));
const passed = (text) => console.log(`ok  ${text}`);

const checkData = () => {
    const { chats, conversations, stream, expected } = createData();

    assert.equal(chats.length, 500);
    assert.equal(conversations.get(1).length, 5000);
    assert.equal(JSON.stringify(chats), read('chats.json').toString());
    assert.equal(JSON.stringify(stream), read('stream.json').toString());
    assert.equal(JSON.stringify(expected), read('expected.json').toString());

    const { videos, files } = JSON.parse(read('manifest.json'));

    for (const [id, messages] of conversations) {
        assert.equal(JSON.stringify(messages), read(`messages/${id}.json`).toString());

        for (const { photo, video, voice, sticker, link } of messages) {
            const names = [
                photo?.file,
                video?.file,
                video?.poster,
                voice?.file,
                sticker?.file,
                link?.image,
            ];

            for (const name of names.filter(Boolean)) assert(files[name], name);
        }
    }

    assert.equal(Boolean(files['video/CREDITS.txt']), videos === 'big-buck-bunny');
    passed(`data matches a fresh run, every file it names exists, videos: ${videos}`);

    if (!secondFolder) return;

    assert(read('manifest.json').equals(readFileSync(path.join(secondFolder, 'manifest.json'))));
    passed(`${Object.keys(files).length} files are identical in the second folder`);
};

const readCode = (name, frame, width, height) => {
    const filter = `select=eq(n\\,${frame}),format=gray`;
    const pixels = execFileSync(
        'ffmpeg',
        [
            '-v',
            'error',
            '-i',
            path.join(folder, name),
            '-vf',
            filter,
            '-frames:v',
            '1',
            '-f',
            'rawvideo',
            '-',
        ],
        { maxBuffer: 1 << 26 },
    );
    const cell = width / 40;
    const row = Math.floor(height / 20 + cell / 2);
    const cells = Array.from(
        { length: 16 },
        (_, index) => pixels[row * width + Math.floor((index + 2.5) * cell)] > 127,
    );
    const bits = cells.slice(2, 14);

    assert.deepEqual([cells[0], cells[1], cells[15]], [true, false, true]);
    assert.equal(cells[14], bits.filter(Boolean).length % 2 === 1);

    return bits.reduce((sum, bit, index) => sum + Number(bit) * 2 ** index, 0);
};

const checkCodes = () => {
    for (const frame of [0, 1, 420, 2047, 3599]) {
        assert.equal(readCode('video/film.mp4', frame, 1920, 1080), frame);
    }

    for (let clip = 1; clip <= 12; clip++) {
        const name = `video/${String(clip).padStart(3, '0')}`;

        assert.equal(readCode(`${name}.mp4`, 599, 1280, 720), 599);
        assert.equal(readCode(`${name}.jpg`, 0, 1280, 720), 0);
    }

    assert.equal(readCode('video/film.jpg', 0, 1920, 1080), 0);
    assert.equal(readCode('photos/400.jpg', 0, 1280, 960), 400);
    assert.equal(readCode('album/020.jpg', 0, 4032, 3024), 20);
    passed('frame and photo numbers are readable from the pixels');
};

const fetchPart = async (range) => {
    const response = await fetch(`${base}/video/film.mp4`, { headers: { Range: range } });

    return { response, body: Buffer.from(await response.arrayBuffer()) };
};

const checkRanges = async () => {
    const film = read('video/film.mp4');
    const cases = [
        ['bytes=0-99', film.subarray(0, 100)],
        ['bytes=1000000-1200000', film.subarray(1_000_000, 1_200_001)],
        [`bytes=${film.length - 50}-`, film.subarray(-50)],
        ['bytes=-70', film.subarray(-70)],
    ];

    for (const [range, expected] of cases) {
        const { response, body } = await fetchPart(range);
        const start = film.length - expected.length;

        assert.equal(response.status, 206);
        assert(body.equals(expected), range);

        if (range.startsWith('bytes=-')) {
            assert.equal(
                response.headers.get('content-range'),
                `bytes ${start}-${film.length - 1}/${film.length}`,
            );
        }
    }

    assert.equal((await fetchPart(`bytes=${film.length}-`)).response.status, 416);
    assert.equal((await fetch(`${base}/..%2fmanifest.json`)).status, 404);
    passed('range requests return the right bytes');
};

const checkBandwidth = async () => {
    const bytes = 5_000_000;
    const measureRate = async (connections) => {
        const start = performance.now();
        const share = bytes / connections;
        await Promise.all(
            Array.from({ length: connections }, (_, index) =>
                fetchPart(`bytes=${index * share}-${(index + 1) * share - 1}`),
            ),
        );

        return bytes / ((performance.now() - start - LATENCY_MS) / 1000);
    };

    for (const connections of [1, 5]) {
        const rate = await measureRate(connections);

        assert(Math.abs(rate / BYTES_PER_SECOND - 1) < 0.05, `${rate} bytes/s`);
        passed(`${connections} connection(s) share ${((rate * 8) / 1e6).toFixed(1)} Mbit/s`);
    }

    // the middle of five, because other programs can pause a single request
    const measureTime = async (range) => {
        const times = [];

        for (let i = 0; i < 5; i++) {
            const start = performance.now();
            await fetchPart(range);
            times.push(performance.now() - start);
        }

        return times.sort((a, b) => a - b)[2];
    };

    for (const size of [1, 200_000]) {
        const time = await measureTime(`bytes=0-${size - 1}`);
        const expected = LATENCY_MS + (size / BYTES_PER_SECOND) * 1000;

        assert(Math.abs(time - expected) < 10, `${time} ms`);
        passed(`${size} bytes take ${time.toFixed(0)} ms, planned ${expected.toFixed(0)} ms`);
    }
};

const checkStream = async () => {
    const control = `${base}/control/stream?seconds=${STREAM_SECONDS}`;

    assert.equal((await fetch(control, { method: 'POST' })).status, 409);

    const socket = new WebSocket(`${base.replace('http', 'ws')}/stream`);
    await new Promise((resolve) => socket.addEventListener('open', resolve));
    const times = [];
    const ids = [];
    const ended = new Promise((resolve) => {
        socket.addEventListener('message', ({ data }) => {
            const { type, message, author } = JSON.parse(data);

            if (type === 'typing' && author === null) return resolve();
            if (type !== 'message') return;

            times.push(performance.now());
            ids.push(message.id);
        });
    });

    assert.equal((await fetch(control, { method: 'POST' })).status, 202);
    await ended;
    const closed = new Promise((resolve) => socket.addEventListener('close', resolve));
    socket.close();
    await closed;

    const count = STREAM_SECONDS * STREAM_RATE;
    const rate = ((count - 1) * 1000) / (times.at(-1) - times[0]);
    const gaps = times.slice(1).map((time, index) => time - times[index]);

    assert.deepEqual(
        ids,
        Array.from({ length: count }, (_, index) => 5001 + index),
    );
    assert(Math.abs(rate / STREAM_RATE - 1) < 0.02, `${rate} messages/s`);
    passed(
        `${count} messages at ${rate.toFixed(2)}/s, longest gap ${Math.max(...gaps).toFixed(0)} ms`,
    );
};

checkData();
checkCodes();
// a process of its own, as in a real run, so that the checks do not slow it down
const server = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'server.mjs'), folder, `${CHECK_PORT}`],
    { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true },
);
await once(server.stdout, 'data');

try {
    await checkRanges();
    await checkBandwidth();
    await checkStream();
} finally {
    server.kill();
}
