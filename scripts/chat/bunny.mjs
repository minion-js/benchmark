// Replaces the generated film with one minute of Big Buck Bunny. It downloads nothing.
// Usage: node scripts/chat/bunny.mjs <mp4> <torrent> [folder]
//
// Big Buck Bunny, (c) 2008 Blender Foundation, www.bigbuckbunny.org, CC BY 3.0. 60 fps version of 2013.
// mp4:     https://download.blender.org/demo/movies/BBB/bbb_sunflower_1080p_60fps_normal.mp4.zip
//          (355,019,001 bytes, extract it first)
// torrent: http://distribution.bbb3d.renderfarming.net/video/mp4/bbb_sunflower_1080p_60fps_normal.mp4.torrent
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { writeManifest } from './files.mjs';
import { encodeVideo } from './media.mjs';

const MOVIE_BYTES = 355_856_562;
const START_SECONDS = 60;
const HASH_BYTES = 20;

const [movie, torrent, folder = 'chat/data'] = process.argv.slice(2);

// no checksum is published beside the file; the torrent of its makers holds one sha-1 per piece
const verifyMovie = async () => {
    if (statSync(movie).size !== MOVIE_BYTES) throw new Error(`Expected ${MOVIE_BYTES} bytes`);

    const info = readFileSync(torrent);
    const text = info.toString('latin1');

    if (!text.includes(`6:lengthi${MOVIE_BYTES}e`)) throw new Error('Torrent of another file');

    const pieceBytes = Number(/12:piece lengthi(\d+)e/.exec(text)[1]);
    const pieces = /6:pieces(\d+):/.exec(text);
    let offset = pieces.index + pieces[0].length;
    const full = createHash('sha256');

    for await (const piece of createReadStream(movie, { highWaterMark: pieceBytes })) {
        const expected = info.subarray(offset, offset + HASH_BYTES);

        if (!createHash('sha1').update(piece).digest().equals(expected)) {
            throw new Error('The movie differs from its torrent');
        }

        full.update(piece);
        offset += HASH_BYTES;
    }

    return full.digest('hex');
};

console.log(`SHA-256 ${await verifyMovie()}`);
await encodeVideo({
    input: ['-ss', `${START_SECONDS}`, '-i', movie],
    output: path.join(folder, 'video/film.mp4'),
    width: 1920,
    height: 1080,
    seconds: 60,
    bitrate: '12M',
    filter: 'scale=1920:1080',
});
writeManifest(folder);
