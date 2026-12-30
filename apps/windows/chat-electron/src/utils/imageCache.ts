const MAX_BYTES = 96 * 1024 * 1024;
const BYTES_PER_PIXEL = 4;

const images = new Map<string, HTMLImageElement>();
let bytes = 0;

const bytesOf = (image: HTMLImageElement) =>
    image.naturalWidth * image.naturalHeight * BYTES_PER_PIXEL;

// the server forbids caching, but chromium reuses an image while the document still holds it
export const rememberImage = (loaded: HTMLImageElement) => {
    const { src } = loaded;
    const known = images.get(src);

    if (known) {
        images.delete(src);
        images.set(src, known);

        return;
    }

    const image = new Image();
    image.src = src;
    images.set(src, image);
    bytes += bytesOf(loaded);

    for (const [oldest, old] of images) {
        if (bytes <= MAX_BYTES) break;

        bytes -= bytesOf(old);
        images.delete(oldest);
    }
};
