import { standard } from './easing.ts';

export const MESSAGE_DURATION = 180;
export const EXPAND_DURATION = 250;
export const PAGE_DURATION = 300;

type Motion = {
    duration: number;
    easing?: (progress: number) => number;
    onFrame: (progress: number) => void;
    onEnd?: () => void;
};

// calls onFrame in every frame until the returned function stops it
export const runMotion = ({ duration, easing = standard, onFrame, onEnd }: Motion) => {
    const start = performance.now();

    const step = () => {
        const progress = Math.min(1, (performance.now() - start) / duration);

        onFrame(easing(progress));

        if (progress < 1) frame = requestAnimationFrame(step);
        else onEnd?.();
    };

    let frame = requestAnimationFrame(step);

    onFrame(easing(0));

    return () => cancelAnimationFrame(frame);
};

export const loopFrames = (onFrame: (elapsed: number) => void) => {
    const start = performance.now();

    const step = () => {
        onFrame(performance.now() - start);
        frame = requestAnimationFrame(step);
    };

    let frame = requestAnimationFrame(step);

    return () => cancelAnimationFrame(frame);
};
