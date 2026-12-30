import { fit } from './fit.ts';

type Size = { width: number; height: number };
type Point = { x: number; y: number };

export const DOUBLE_TAP_SCALE = 2.5;

// keeps the edges of the photo at or outside the window
export const clampOffset = (offset: Point, photo: Size, window: Size): Point => {
    const { width, height } = fit(photo, window);
    const maxX = Math.max(0, (width * DOUBLE_TAP_SCALE - window.width) / 2);
    const maxY = Math.max(0, (height * DOUBLE_TAP_SCALE - window.height) / 2);

    return {
        x: Math.min(maxX, Math.max(-maxX, offset.x)),
        y: Math.min(maxY, Math.max(-maxY, offset.y)),
    };
};

// the tapped point of the photo stays where it is
export const getZoomOffset = (point: Point, photo: Size, window: Size) =>
    clampOffset(
        {
            x: (1 - DOUBLE_TAP_SCALE) * (point.x - window.width / 2),
            y: (1 - DOUBLE_TAP_SCALE) * (point.y - window.height / 2),
        },
        photo,
        window,
    );
