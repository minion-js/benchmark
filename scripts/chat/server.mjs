// Usage: node scripts/chat/server.mjs [folder] [port]. Serves the data folder of generate.mjs on this PC only
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

import { assertSilent } from './silence.mjs';

export const LATENCY_MS = 40;
export const BYTES_PER_SECOND = 50_000_000 / 8;
export const STREAM_RATE = 20;
const CHUNK_BYTES = 16 * 1024;
// a busy pc pauses the server; a running transfer may make up this much
const CATCH_UP_MS = 100;
// windows timers can be this late
const TIMER_STEP_MS = 16;
const WEBSOCKET_KEY = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const OPCODE_TEXT = 0x81;
const OPCODE_CLOSE = 0x88;
const TYPES = {
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.mp4': 'video/mp4',
    '.m4a': 'audio/mp4',
    '.json': 'application/json',
    '.txt': 'text/plain; charset=utf-8',
};

const nextTurn = () => new Promise((resolve) => setImmediate(resolve));
const waitUntil = async (time) => {
    const rest = time - performance.now();

    if (rest > TIMER_STEP_MS) {
        await new Promise((resolve) => setTimeout(resolve, rest - TIMER_STEP_MS));
    }

    // the last part is polled, so that every app gets the same delay
    while (performance.now() < time) await nextTurn();
};

const parseRange = (header, size) => {
    const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(header) ?? [];

    if (!first && !last) return;
    if (!first) return { start: Math.max(size - Number(last), 0), end: size - 1 };

    return {
        start: Number(first),
        end: last ? Math.min(Number(last), size - 1) : size - 1,
    };
};

const encodeFrame = (opcode, content) => {
    const { length } = content;
    const header = length < 126 ? Buffer.from([opcode, length]) : Buffer.from([opcode, 126, 0, 0]);

    if (length >= 126) header.writeUInt16BE(length, 2);

    return Buffer.concat([header, content]);
};

export const startServer = (folder, port) => {
    const { files } = JSON.parse(readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
    const stream = JSON.parse(readFileSync(path.join(folder, 'stream.json'), 'utf8'));
    const sockets = new Set();
    let log = [];
    let nextFree = 0;
    let transfers = 0;
    let streamRun = 0;

    // one line for all connections, like a phone or a home connection
    const waitForLine = async (bytes) => {
        nextFree =
            Math.max(nextFree, performance.now() - CATCH_UP_MS) + (bytes / BYTES_PER_SECOND) * 1000;
        await waitUntil(nextFree);
    };
    const send = (value) => {
        const frame = encodeFrame(OPCODE_TEXT, Buffer.from(JSON.stringify(value)));

        for (const socket of sockets) socket.write(frame);
    };
    const playStream = async (seconds) => {
        const run = ++streamRun;
        const start = performance.now() + LATENCY_MS;

        for (const [index, message] of stream.slice(0, seconds * STREAM_RATE).entries()) {
            // deadlines count from the start, so late timers do not add up
            await waitUntil(start + (index * 1000) / STREAM_RATE);

            if (run !== streamRun) return;
            if (index % STREAM_RATE === 0)
                send({ type: 'typing', author: 5 + ((index / STREAM_RATE) % 7) });

            send({ type: 'message', message });
        }

        send({ type: 'typing', author: null });
    };
    const handleControl = (request, response, url) => {
        if (request.method === 'GET' && url.pathname === '/control/log') {
            response.end(JSON.stringify(log));
            log = [];

            return;
        }

        if (request.method === 'POST' && url.pathname === '/control/stream') {
            // without a listener the scenario would measure an idle app
            response.writeHead(sockets.size ? 202 : 409).end();

            if (sockets.size) playStream(Number(url.searchParams.get('seconds')));

            return;
        }

        response.writeHead(404).end();
    };

    const server = createServer(async (request, response) => {
        const url = new URL(request.url, 'http://localhost');

        if (url.pathname.startsWith('/control/')) return handleControl(request, response, url);

        const name = url.pathname.slice(1);
        const { range } = request.headers;
        log.push({ time: Date.now(), method: request.method, name, range });
        await waitUntil(performance.now() + LATENCY_MS);

        // only names of the manifest are served, so a path cannot leave the folder
        if (!Object.hasOwn(files, name)) return response.writeHead(404).end();

        const size = files[name].bytes;
        const part = range && parseRange(range, size);
        const headers = {
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'no-store',
            'Content-Type': TYPES[path.extname(name)],
        };

        if (part && part.start > part.end) {
            return response.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
        }

        const { start, end } = part || { start: 0, end: size - 1 };
        headers['Content-Length'] = end - start + 1;

        if (part) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;

        response.writeHead(part ? 206 : 200, headers);

        if (request.method === 'HEAD') return response.end();

        const source = createReadStream(path.join(folder, name), {
            start,
            end,
            highWaterMark: CHUNK_BYTES,
        });

        // after a pause there is nothing to make up
        if (!transfers++) nextFree = Math.max(nextFree, performance.now());

        // players close a video request early, which is not an error
        await pipeline(
            source,
            async function* (chunks) {
                for await (const chunk of chunks) {
                    await waitForLine(chunk.length);
                    yield chunk;
                }
            },
            response,
        ).catch(() => null);
        transfers--;
    });

    server.on('upgrade', (request, socket) => {
        const accept = createHash('sha1')
            .update(request.headers['sec-websocket-key'] + WEBSOCKET_KEY)
            .digest('base64');
        socket.write(
            'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
                `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
        );
        socket.setNoDelay();
        sockets.add(socket);
        // apps only listen: the first byte of a close frame is all that matters
        socket.on('data', (data) => {
            if (data[0] === OPCODE_CLOSE) socket.end(encodeFrame(OPCODE_CLOSE, Buffer.alloc(0)));
        });
        socket.on('close', () => sockets.delete(socket));
        // a killed app resets the connection
        socket.on('error', () => socket.destroy());
    });

    return new Promise((resolve) => {
        server.listen(port, '127.0.0.1', () => resolve(server));
    });
};

if (import.meta.main) {
    const [folder = 'chat/data', port = '8787'] = process.argv.slice(2);

    // runs without permission to make a sound never get the original files
    if (process.env.BENCH_SILENT) assertSilent(folder);

    await startServer(folder, Number(port));
    console.log(`http://127.0.0.1:${port}`);
}
