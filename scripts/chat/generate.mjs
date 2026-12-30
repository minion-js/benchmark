// Usage: node scripts/chat/generate.mjs [folder]. Needs ffmpeg on the path. Default folder: chat/data
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { constants, setPriority } from 'node:os';
import path from 'node:path';

import { createData } from './data.mjs';
import { writeManifest } from './files.mjs';
import { createMedia } from './media.mjs';

// ffmpeg inherits it
setPriority(constants.priority.PRIORITY_LOW);

const folder = path.resolve(process.argv[2] ?? 'chat/data');
const { people, chats, conversations, stream, voices, expected } = createData();
const writeJson = (name, value) =>
    writeFileSync(path.join(folder, name), JSON.stringify(value), 'utf8');

rmSync(path.join(folder, 'messages'), { recursive: true, force: true });
rmSync(path.join(folder, 'video'), { recursive: true, force: true });
mkdirSync(path.join(folder, 'messages'), { recursive: true });
writeJson('people.json', people);
writeJson('chats.json', chats);
writeJson('stream.json', stream);
writeJson('expected.json', expected);

for (const [id, messages] of conversations) writeJson(`messages/${id}.json`, messages);

await createMedia(folder, voices);
writeManifest(folder, 'generated');
console.log(`Saved ${folder}`);
