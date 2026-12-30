// Copies the generated data that the app packages: node scripts/data.mjs <data folder>
import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve(process.argv[2]);
const root = path.resolve(import.meta.dirname, '..');

await mkdir(path.join(root, 'src/data'), { recursive: true });

await Promise.all([
    cp(path.join(source, 'people.json'), path.join(root, 'src/data/people.json')),
    cp(path.join(source, 'chats.json'), path.join(root, 'src/data/chats.json')),
    cp(path.join(source, 'messages'), path.join(root, 'public/messages'), { recursive: true }),
]);
