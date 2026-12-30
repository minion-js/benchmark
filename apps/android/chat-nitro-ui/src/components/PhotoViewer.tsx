import {
    GestureRecognizerState,
    Image,
    PanGestureRecognizer,
    TapGestureRecognizer,
    View,
    type ViewRef,
} from 'nitro-ui-renderer';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';

import type { Photo, PhotoMessage } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { createImage } from '../utils/images.ts';
import { FILL } from '../utils/metrics.ts';
import { PAGE_DURATION, runMotion } from '../utils/motion.ts';
import { platform } from '../utils/platform.ts';
import { useTheme } from '../utils/theme.ts';
import { useDismiss } from '../utils/useDismiss.ts';
import { useWindowSize } from '../utils/useWindowSize.ts';
import { clampOffset, DOUBLE_TAP_SCALE, getZoomOffset } from '../utils/zoom.ts';
import { ExpandingMedia, type Place } from './ExpandingMedia.tsx';

const ZOOM_DURATION = 250;
const SWIPE_VELOCITY = 400;
const NOT_ZOOMED = { scale: 1, x: 0, y: 0 };

type PhotoPageProps = {
    photo: Photo;
    zoomed: boolean;
    content: RefObject<ViewRef | null> | undefined;
};

const PhotoPage = ({ photo, zoomed, content }: PhotoPageProps) => {
    const window = useWindowSize();
    const image = useMemo(() => createImage(photo.file), [photo.file]);
    const original = useMemo(
        () => (zoomed ? createImage(photo.file) : undefined),
        [photo.file, zoomed],
    );

    return (
        <View ref={content} layout={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <View layout={fit(photo, window)}>
                <Image image={image} layout={FILL} />
                {original && <Image image={original} decodeSize='original' layout={FILL} />}
            </View>
        </View>
    );
};

type PhotoViewerProps = {
    photos: PhotoMessage[];
    initialId: number;
    getOrigin: (id: number) => Place | undefined;
    onClosed: () => void;
};

export const PhotoViewer = ({ photos, initialId, getOrigin, onClosed }: PhotoViewerProps) => {
    const { isDark } = useTheme();
    const window = useWindowSize();
    const [index, setIndex] = useState(() => photos.findIndex(({ id }) => id === initialId));
    const [origin, setOrigin] = useState(() => getOrigin(initialId));
    const [isOpen, setIsOpen] = useState(true);
    const [isZoomed, setIsZoomed] = useState(false);
    const strip = useRef<ViewRef>(null);
    const content = useRef<ViewRef>(null);
    const offset = useRef(-index * window.width);
    const zoom = useRef(NOT_ZOOMED);
    const panStart = useRef({ offset: 0, zoom: NOT_ZOOMED });
    const stopMotion = useRef(() => {});

    const moveStrip = (x: number) => {
        offset.current = x;
        strip.current!.setTranslation(x, 0, 0);
    };

    const setZoom = (next: typeof NOT_ZOOMED) => {
        zoom.current = next;
        content.current!.setTranslation(next.x, next.y, 0);
        content.current!.setScale(next.scale, next.scale, 1);
    };

    const animateZoom = (end: typeof NOT_ZOOMED) => {
        const start = zoom.current;
        const between = (from: number, to: number, progress: number) =>
            from + (to - from) * progress;

        stopMotion.current();
        setIsZoomed(end.scale > 1);
        stopMotion.current = runMotion({
            duration: ZOOM_DURATION,
            onFrame: (progress) =>
                setZoom({
                    scale: between(start.scale, end.scale, progress),
                    x: between(start.x, end.x, progress),
                    y: between(start.y, end.y, progress),
                }),
        });
    };

    const showPage = (next: number) => {
        const start = offset.current;
        const distance = -next * window.width - start;

        setIndex(next);
        stopMotion.current = runMotion({
            duration: PAGE_DURATION,
            onFrame: (progress) => moveStrip(start + distance * progress),
        });
    };

    const handlePan = (pan: PanGestureRecognizer, view: ViewRef) => {
        const { x, y } = pan.translation(view);

        if (pan.state === GestureRecognizerState.Began) {
            stopMotion.current();
            panStart.current = { offset: offset.current, zoom: zoom.current };
        }

        const start = panStart.current;

        if (start.zoom.scale > 1) {
            const moved = { x: start.zoom.x + x, y: start.zoom.y + y };

            setZoom({
                scale: start.zoom.scale,
                ...clampOffset(moved, photos[index].photo, window),
            });

            return;
        }

        if (
            pan.state === GestureRecognizerState.Began ||
            pan.state === GestureRecognizerState.Changed
        ) {
            const end = -(photos.length - 1) * window.width;

            moveStrip(Math.min(0, Math.max(end, start.offset + x)));

            return;
        }

        const velocity = pan.velocity(view).x;
        const isFast = Math.abs(velocity) > SWIPE_VELOCITY;
        const page = -offset.current / window.width;
        const next = isFast ? index - Math.sign(velocity) : Math.round(page);

        showPage(Math.min(photos.length - 1, Math.max(0, next)));
    };

    const handleDoubleTap = (tap: TapGestureRecognizer, view: ViewRef) => {
        if (zoom.current.scale > 1) {
            animateZoom(NOT_ZOOMED);

            return;
        }

        const point = getZoomOffset(tap.location(view), photos[index].photo, window);

        animateZoom({ scale: DOUBLE_TAP_SCALE, ...point });
    };

    const handlers = useRef({ handlePan, handleDoubleTap });

    handlers.current = { handlePan, handleDoubleTap };

    const [gestures] = useState(() => {
        const pan = new PanGestureRecognizer();
        const doubleTap = new TapGestureRecognizer();

        pan.onPan = (recognizer, view) => handlers.current.handlePan(recognizer, view as ViewRef);
        doubleTap.numberOfTapsRequired = 2;
        doubleTap.onTap = (recognizer, view) =>
            handlers.current.handleDoubleTap(recognizer, view as ViewRef);

        return [pan, doubleTap];
    });

    useEffect(() => {
        platform.setBars(true, false);

        return () => {
            stopMotion.current();
            platform.setBars(isDark, false);
        };
    }, [isDark]);

    const close = () => {
        moveStrip(-index * window.width);
        setOrigin(getOrigin(photos[index].id) ?? origin);
        setIsOpen(false);

        if (zoom.current.scale > 1) animateZoom(NOT_ZOOMED);
        else stopMotion.current();
    };

    useDismiss(close);

    return (
        <ExpandingMedia
            origin={origin}
            media={photos[index].photo}
            open={isOpen}
            onClosed={onClosed}
        >
            <View gestureRecognizers={gestures} layout={FILL}>
                <View ref={strip} layout={FILL} style={{ translateX: -index * window.width }}>
                    {[index - 1, index, index + 1]
                        .filter((page) => photos[page])
                        .map((page) => (
                            <View
                                key={photos[page].id}
                                layout={{
                                    position: 'absolute',
                                    left: page * window.width,
                                    top: 0,
                                    bottom: 0,
                                    width: window.width,
                                }}
                            >
                                <PhotoPage
                                    photo={photos[page].photo}
                                    zoomed={isZoomed && page === index}
                                    content={page === index ? content : undefined}
                                />
                            </View>
                        ))}
                </View>
            </View>
        </ExpandingMedia>
    );
};
