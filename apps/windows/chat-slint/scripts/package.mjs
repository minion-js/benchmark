// Usage: node scripts/package.mjs <data folder> <output folder>. Needs FFMPEG_DIR and LIBCLANG_PATH
import { execFileSync } from 'node:child_process';
import { cp, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';

const DATA = ['people.json', 'chats.json', 'messages'];
const LIBRARY = /^(avcodec|avformat|avutil|swresample|swscale)-\d+\.dll$/;
const [dataFolder, outputFolder] = process.argv.slice(2).map((folder) => path.resolve(folder));
const root = path.resolve(import.meta.dirname, '..');
const target = path.join(outputFolder, 'target');
const app = path.join(outputFolder, 'app');
const libraries = path.join(process.env.FFMPEG_DIR, 'bin');

execFileSync('cargo', ['build', '--release', '--locked', '--target-dir', target], {
    cwd: root,
    stdio: 'inherit',
});
await mkdir(app, { recursive: true });
await cp(path.join(target, 'release/chat-slint.exe'), path.join(app, 'chat-slint.exe'));

for (const name of DATA) {
    await cp(path.join(dataFolder, name), path.join(app, 'data', name), { recursive: true });
}

for (const name of await readdir(libraries)) {
    if (LIBRARY.test(name)) await cp(path.join(libraries, name), path.join(app, name));
}
