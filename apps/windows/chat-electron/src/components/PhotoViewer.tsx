import {
    type MouseEvent,
    type PointerEvent,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
    type WheelEvent,
} from 'react';

import type { PhotoMessage } from '../types';
import { mediaUrl } from '../utils/data';
import { useEscape } from '../utils/escape';
import { CURVE, fitSize, OPEN_MS, toTransform } from '../utils/motion';

const MAX_ZOOM = 5;
const CLICK_ZOOM = 2.5;
const WHEEL_ZOOM = 0.002;
const FITTED = { scale: 1, x: 0, y: 0 };

type Props = {
    photos: PhotoMessage[];
    opened: PhotoMessage;
    source: HTMLElement;
    onClosed: () => void;
};

const limit = (value: number, maximum: number) => Math.min(Math.max(value, -maximum), maximum);

export const PhotoViewer = ({ photos, opened, source, onClosed }: Props) => {
    const [index, setIndex] = useState(() => photos.indexOf(opened));
    const [size, setSize] = useState({ width: innerWidth, height: innerHeight });
    const image = useRef<HTMLImageElement>(null);
    const zoom = useRef(FITTED);
    const isClosing = useRef(false);

    const movePhoto = (from: HTMLElement, direction: PlaybackDirection) => {
        const start = from.getBoundingClientRect();
        const end = image.current!.getBoundingClientRect();

        return image.current!.animate(
            { transform: [toTransform(start, end), 'none'] },
            { duration: OPEN_MS, easing: CURVE, direction, fill: 'backwards' },
        ).finished;
    };
    const setZoom = (scale: number, x: number, y: number, duration = 0) => {
        const { offsetWidth, offsetHeight, style } = image.current!;
        zoom.current = {
            scale,
            x: limit(x, Math.max(0, (offsetWidth * scale - size.width) / 2)),
            y: limit(y, Math.max(0, (offsetHeight * scale - size.height) / 2)),
        };
        style.transition = duration ? `transform ${duration}ms ${CURVE}` : '';
        style.transform = `translate(${zoom.current.x}px, ${zoom.current.y}px) scale(${scale})`;
    };
    const zoomAt = (event: MouseEvent, scale: number, duration?: number) => {
        const { x, y, scale: previous } = zoom.current;
        const pointerX = event.clientX - size.width / 2;
        const pointerY = event.clientY - size.height / 2;
        const factor = scale / previous;

        setZoom(
            scale,
            pointerX - (pointerX - x) * factor,
            pointerY - (pointerY - y) * factor,
            duration,
        );
    };

    const handleWheel = (event: WheelEvent) => {
        if (!event.ctrlKey) return;

        const scale = zoom.current.scale * Math.exp(-event.deltaY * WHEEL_ZOOM);
        zoomAt(event, Math.min(Math.max(scale, 1), MAX_ZOOM));
    };
    const handleDoubleClick = (event: MouseEvent) =>
        zoomAt(event, zoom.current.scale > 1 ? 1 : CLICK_ZOOM, OPEN_MS);
    const handlePointerMove = (event: PointerEvent) => {
        if (!event.buttons || zoom.current.scale === 1) return;

        const { scale, x, y } = zoom.current;
        event.currentTarget.setPointerCapture(event.pointerId);
        setZoom(scale, x + event.movementX, y + event.movementY);
    };
    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];

        if (!step) return;

        event.preventDefault();

        if (!photos[index + step] || isClosing.current) return;

        setZoom(1, 0, 0);
        setIndex(index + step);
    });
    const close = async () => {
        if (isClosing.current) return;

        isClosing.current = true;
        setZoom(1, 0, 0);
        const row = document.querySelector<HTMLElement>(`[data-photo="${photos[index].id}"]`);
        await movePhoto(row ?? source, 'reverse');
        onClosed();
    };

    useEscape(close);

    useLayoutEffect(() => {
        movePhoto(source, 'normal');
    }, []);

    useEffect(() => {
        const handleResize = () => setSize({ width: innerWidth, height: innerHeight });
        addEventListener('keydown', handleKey);
        addEventListener('resize', handleResize);

        return () => {
            removeEventListener('keydown', handleKey);
            removeEventListener('resize', handleResize);
        };
    }, []);

    return (
        <div
            className="viewer"
            onWheel={handleWheel}
            onDoubleClick={handleDoubleClick}
            onPointerMove={handlePointerMove}
        >
            <div className="viewer__strip" style={{ transform: `translateX(${-index * 100}%)` }}>
                {[index - 1, index, index + 1]
                    .filter((position) => photos[position])
                    .map((position) => {
                        const { photo } = photos[position];

                        return (
                            <div
                                key={position}
                                className="viewer__page"
                                style={{ left: `${position * 100}%` }}
                            >
                                <img
                                    ref={position === index ? image : undefined}
                                    className="image"
                                    style={fitSize(photo, size)}
                                    src={mediaUrl(photo.file)}
                                    alt=""
                                    decoding="async"
                                    draggable={false}
                                />
                            </div>
                        );
                    })}
            </div>
        </div>
    );
};
