// Copies the generated data that the app packages: node scripts/data.mjs <data folder>
// The Android version runs this file, too. Its messages go to the public folder of that app.
import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve(process.argv[2]);
const data = path.resolve(import.meta.dirname, '../src/data');

await mkdir(data, { recursive: true });

await Promise.all([
    cp(path.join(source, 'people.json'), path.join(data, 'people.json')),
    cp(path.join(source, 'chats.json'), path.join(data, 'chats.json')),
    cp(path.join(source, 'messages'), path.resolve('public/messages'), { recursive: true }),
]);
