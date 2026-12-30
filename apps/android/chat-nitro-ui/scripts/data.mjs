// Copies the generated data that the app packages: node scripts/data.mjs <data folder>
import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve(process.argv[2]);
const app = path.resolve(import.meta.dirname, '..');
const data = path.join(app, 'src/data');

await mkdir(data, { recursive: true });

await Promise.all([
    cp(path.join(source, 'people.json'), path.join(data, 'people.json')),
    cp(path.join(source, 'chats.json'), path.join(data, 'chats.json')),
    cp(path.join(source, 'messages'), path.join(app, 'android/app/src/main/assets/messages'), {
        recursive: true,
    }),
]);
