import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// one ffmpeg call per group of files; frames are raw pixels or samples written to its input
export const runFfmpeg = async (options, frames = []) => {
    const child = spawn('ffmpeg', ['-v', 'error', '-y', ...options], {
        stdio: ['pipe', 'inherit', 'inherit'],
        windowsHide: true,
    });
    const closed = once(child, 'close');

    for (const frame of frames) {
        if (!child.stdin.write(frame)) await once(child.stdin, 'drain');
    }

    child.stdin.end();
    const [code] = await closed;

    if (code) throw new Error(`ffmpeg ended with code ${code}`);
};

// videos: 'generated' or 'big-buck-bunny'
export const writeManifest = (folder, videos) => {
    const names = readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== 'manifest.json')
        .map((entry) =>
            path.relative(folder, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'),
        )
        .sort();
    const files = Object.fromEntries(
        names.map((name) => {
            const content = readFileSync(path.join(folder, name));

            return [
                name,
                {
                    bytes: content.length,
                    sha256: createHash('sha256').update(content).digest('hex'),
                },
            ];
        }),
    );
    writeFileSync(
        path.join(folder, 'manifest.json'),
        `${JSON.stringify({ videos, files }, null, 1)}\n`,
    );
};
