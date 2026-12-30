type Curve = readonly [number, number, number, number];

const SOLVE_STEPS = 20;

const getPoint = (start: number, end: number, t: number) =>
    3 * start * t * (1 - t) ** 2 + 3 * end * t ** 2 * (1 - t) + t ** 3;

// NitroUI has four fixed curves, this one follows a CSS cubic-bezier
export const cubicBezier =
    ([x1, y1, x2, y2]: Curve) =>
    (progress: number) => {
        if (progress <= 0 || progress >= 1) return Math.min(1, Math.max(0, progress));

        let low = 0;
        let high = 1;

        for (let step = 0; step < SOLVE_STEPS; step++) {
            const middle = (low + high) / 2;

            if (getPoint(x1, x2, middle) < progress) low = middle;
            else high = middle;
        }

        return getPoint(y1, y2, low);
    };

export const standard = cubicBezier([0.2, 0, 0, 1]);
export const linear = (progress: number) => progress;
