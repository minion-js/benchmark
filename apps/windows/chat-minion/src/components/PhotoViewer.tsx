import { Image, useMinionApp, useZoomController, View, Zoomable } from 'minion-js';
import { useKeyboardShortcut } from 'minion-js/keyboard';
import { useAnimatedStyle, useSharedValue, withTiming } from 'minion-js/motion';
import type { WindowRect } from 'minion-js/window';
import { useEffect, useState } from 'react';

import { mediaUrl, type Photo, type PhotoMessage } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { EASING } from '../utils/motion.ts';
import { ExpandingMedia } from './ExpandingMedia.tsx';

const PAGE_DURATION = 300;
const ZOOM_DURATION = 250;
const DOUBLE_CLICK_SCALE = 2.5;
const MAX_SCALE = 5;

const PhotoPage = ({ photo, current }: { photo: Photo; current: boolean }) => {
    const { window } = useMinionApp();
    const zoom = useZoomController();
    const fitted = fit(photo, window);

    useEffect(() => {
        if (!current) zoom.reset({ duration: 0 });
    }, [zoom, current]);

    return (
        <Zoomable
            controller={zoom}
            minScale={1}
            maxScale={MAX_SCALE}
            onDoubleClick={({ x, y }) =>
                zoom.zoomTo(zoom.value.scale > 1 ? 1 : DOUBLE_CLICK_SCALE, {
                    focalX: x,
                    focalY: y,
                    duration: ZOOM_DURATION,
                })
            }
            style={{ flex: 1 }}
        >
            <View
                onWheel={({ ctrlKey }) => !ctrlKey}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
            >
                {/* laid out at the size of the file, so that it is decoded with all its pixels */}
                <Image
                    source={mediaUrl(photo.file)}
                    style={{
                        width: photo.width,
                        height: photo.height,
                        flexShrink: 0,
                        transform: [{ scale: fitted.width / photo.width }],
                    }}
                />
            </View>
        </Zoomable>
    );
};

type PhotoViewerProps = {
    photos: PhotoMessage[];
    initialId: number;
    getPlace: (id: number) => WindowRect | null;
    onClosed: () => void;
};

export const PhotoViewer = ({ photos, initialId, getPlace, onClosed }: PhotoViewerProps) => {
    const { width } = useMinionApp().window;
    const [index, setIndex] = useState(() => photos.findIndex(({ id }) => id === initialId));
    const [origin, setOrigin] = useState(() => getPlace(initialId));
    const [isOpen, setIsOpen] = useState(true);
    const offset = useSharedValue(-index * width);
    const stripStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

    useEffect(() => {
        offset.value = -index * width;
    }, [width]);

    const showPage = (next: number) => {
        if (!photos[next]) return;

        setIndex(next);
        offset.value = withTiming(-next * width, { duration: PAGE_DURATION, easing: EASING });
    };

    const close = () => {
        setOrigin(getPlace(photos[index].id) ?? origin);
        setIsOpen(false);
    };

    useKeyboardShortcut('ArrowRight', () => showPage(index + 1), { repeat: true });
    useKeyboardShortcut('ArrowLeft', () => showPage(index - 1), { repeat: true });
    useKeyboardShortcut('Escape', close);

    return (
        <ExpandingMedia
            origin={origin}
            media={photos[index].photo}
            open={isOpen}
            onClosed={onClosed}
        >
            <View style={[{ flex: 1 }, stripStyle]}>
                {[index - 1, index, index + 1]
                    .filter((page) => photos[page])
                    .map((page) => (
                        <View
                            key={photos[page].id}
                            style={{
                                position: 'absolute',
                                left: page * width,
                                top: 0,
                                bottom: 0,
                                width,
                            }}
                        >
                            <PhotoPage photo={photos[page].photo} current={page === index} />
                        </View>
                    ))}
            </View>
        </ExpandingMedia>
    );
};
