// Copies the generated data that the app packages: node scripts/data.mjs <data folder>
import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve(process.argv[2]);
const data = path.resolve(import.meta.dirname, '../src/data');
const assets = path.resolve(import.meta.dirname, '../android/app/src/main/assets');

await mkdir(data, { recursive: true });

await Promise.all([
    cp(path.join(source, 'people.json'), path.join(data, 'people.json')),
    cp(path.join(source, 'chats.json'), path.join(data, 'chats.json')),
    cp(path.join(source, 'messages'), path.join(assets, 'messages'), { recursive: true }),
]);
