// Copies the data folder without any sound: videos lose their sound track, voice messages turn silent.
// Usage: node scripts/chat/silence.mjs <data folder> <silent folder>
import { execFileSync } from 'node:child_process';
import { cpSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { runFfmpeg, writeManifest } from './files.mjs';

const MAX_SOUND_BYTES = 1 << 28;

const listFiles = (folder, extension) =>
    readdirSync(folder, { recursive: true })
        .filter((name) => name.endsWith(extension))
        .map((name) => path.join(folder, name));

const isSilent = (file) => {
    const streams = execFileSync('ffprobe', [
        ...['-v', 'error', '-select_streams', 'a'],
        ...['-show_entries', 'stream=index', '-of', 'csv=p=0', file],
    ]);

    if (!streams.length) return true;

    const { buffer, byteOffset, length } = execFileSync(
        'ffmpeg',
        ['-v', 'error', '-i', file, '-map', '0:a', '-f', 'f32le', '-'],
        { maxBuffer: MAX_SOUND_BYTES },
    );

    return new Float32Array(buffer.slice(byteOffset, byteOffset + length)).every((v) => v === 0);
};

export const assertSilent = (folder) => {
    const files = [...listFiles(folder, '.mp4'), ...listFiles(folder, '.m4a')];
    const loud = files.filter((file) => !isSilent(file));

    if (loud.length) throw new Error(`These files have sound: ${loud.join(', ')}`);

    console.log(`${files.length} files are silent`);
};

if (import.meta.main) {
    const [source, target] = process.argv.slice(2);
    const { videos } = JSON.parse(readFileSync(path.join(source, 'manifest.json'), 'utf8'));

    cpSync(source, target, { recursive: true });

    for (const file of listFiles(target, '.mp4')) {
        const original = path.join(source, path.relative(target, file));
        await runFfmpeg([
            '-i',
            original,
            '-map',
            '0:v',
            '-c',
            'copy',
            '-movflags',
            '+faststart',
            file,
        ]);
    }

    for (const file of listFiles(target, '.m4a')) {
        const original = path.join(source, path.relative(target, file));
        await runFfmpeg(['-i', original, '-af', 'volume=0', '-c:a', 'aac', file]);
    }

    writeManifest(target, videos);
    assertSilent(target);
}
