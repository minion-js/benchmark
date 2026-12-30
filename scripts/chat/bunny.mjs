// Replaces the generated videos with parts of Big Buck Bunny. It downloads nothing.
// Usage: node scripts/chat/bunny.mjs <mp4> <torrent> [folder]
//
// Big Buck Bunny Copyright (C) 2008 Blender Foundation | www.bigbuckbunny.org
// 60 fps version Copyright (C) 2013 Janus B. Kristensen | bbb3d.renderfarming.net
// Both CC BY 3.0. Changed here: cut, scaled, encoded again, number cells added.
//
// mp4:     https://download.blender.org/demo/movies/BBB/bbb_sunflower_1080p_60fps_normal.mp4.zip
//          (extract it first)
// torrent: http://distribution.bbb3d.renderfarming.net/video/mp4/bbb_sunflower_1080p_60fps_normal.mp4.torrent
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, statSync, writeFileSync } from 'node:fs';
import { constants, setPriority } from 'node:os';
import path from 'node:path';

import { writeManifest } from './files.mjs';
import { encodeVideos } from './media.mjs';

const MOVIE_BYTES = 355_856_562;
const FILM_START = 60;
// parts with the most motion, away from the minute of the film, the titles and the credits
const CLIP_STARTS = [183, 213, 248, 274, 317, 329, 343, 355, 407, 419, 431, 468];
const HASH_BYTES = 20;
const CREDITS = `The videos and their posters in this folder are parts of:

Big Buck Bunny Copyright (C) 2008 Blender Foundation | www.bigbuckbunny.org
60 fps version Copyright (C) 2013 Janus B. Kristensen | bbb3d.renderfarming.net

Both are licensed under Creative Commons Attribution 3.0:
https://creativecommons.org/licenses/by/3.0/

Changes: cut into parts, scaled, encoded again, a row of black and white number
cells added to every frame. The posters are the first frames of the videos.
The authors of the film do not endorse this benchmark.
`;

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
// ffmpeg inherits it
setPriority(constants.priority.PRIORITY_LOW);
await encodeVideos(folder, [
    ...CLIP_STARTS.map((start) => ({
        input: ['-ss', `${start}`, '-i', movie],
        filter: 'scale=1280:720',
    })),
    { input: ['-ss', `${FILM_START}`, '-i', movie], filter: 'scale=1920:1080' },
]);
writeFileSync(path.join(folder, 'video/CREDITS.txt'), CREDITS);
writeManifest(folder, 'big-buck-bunny');
