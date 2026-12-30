import { Image, View } from 'nitro-ui-renderer';
import type { ImageView } from 'nitro-ui-renderer/hybrids';
import { useEffect, useRef } from 'react';

import { getImage } from '../utils/images.ts';
import { loopFrames } from '../utils/motion.ts';

const SIZE = 160;
const COLUMNS = 6;
const ROWS = 4;
const FRAME_DURATION = 1000 / 24;

// NitroUI shows only the first frame of an animated WebP, so this moves the sheet of its frames
export const Sticker = ({ sheet }: { sheet: string }) => {
    const image = useRef<ImageView>(null);

    useEffect(() => {
        let shown = 0;

        return loopFrames((elapsed) => {
            const frame = Math.floor(elapsed / FRAME_DURATION) % (COLUMNS * ROWS);

            if (frame === shown) return;

            shown = frame;
            image.current?.setTranslation(
                -SIZE * (frame % COLUMNS),
                -SIZE * Math.floor(frame / COLUMNS),
                0,
            );
        });
    }, []);

    return (
        <View layout={{ width: SIZE, height: SIZE, overflow: 'hidden' }}>
            <Image
                ref={image}
                image={getImage(sheet)}
                layout={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: SIZE * COLUMNS,
                    height: SIZE * ROWS,
                }}
            />
        </View>
    );
};
