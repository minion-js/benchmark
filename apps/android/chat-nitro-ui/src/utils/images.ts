import { ImageLoader } from 'nitro-ui-renderer/hybrids';

import { createQueue } from './createQueue.ts';
import { mediaUrl } from './data.ts';

type Entry = { bytes: Promise<ArrayBuffer>; loader: ImageLoader };

// a loader keeps one decoded image: up to 0.2 MB for a small one, 2.5 MB for a photo in the list,
// 10 MB for a sticker, so both caches together stay below 96 MB
const SMALL_FOLDERS = ['avatars', 'links'];
const small = { entries: new Map<string, Entry>(), limit: 96 };
const large = { entries: new Map<string, Entry>(), limit: 24 };
const enqueue = createQueue(6);

const createEntry = (path: string): Entry => {
    const bytes = enqueue(async () => (await fetch(mediaUrl(path))).arrayBuffer());

    return { bytes, loader: new ImageLoader(() => bytes) };
};

const getEntry = (path: string) => {
    const { entries, limit } = SMALL_FOLDERS.includes(path.split('/')[0]) ? small : large;
    const entry = entries.get(path) ?? createEntry(path);

    entries.delete(path);
    entries.set(path, entry);

    if (entries.size > limit) entries.delete(entries.keys().next().value!);

    return entry;
};

export const getImage = (path: string) => getEntry(path).loader;

// the same file for a view of another size, so that the image of the list stays decoded
export const createImage = (path: string) => {
    const { bytes } = getEntry(path);

    return new ImageLoader(() => bytes);
};
