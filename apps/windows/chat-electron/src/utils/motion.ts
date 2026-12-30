export const CURVE = 'cubic-bezier(0.2, 0, 0, 1)';
export const OPEN_MS = 250;

export const toTransform = (from: DOMRect, to: DOMRect) => {
    const x = from.x + from.width / 2 - to.x - to.width / 2;
    const y = from.y + from.height / 2 - to.y - to.height / 2;

    return `translate(${x}px, ${y}px) scale(${from.width / to.width})`;
};

export const fitSize = (
    size: { width: number; height: number },
    maximum: { width: number; height: number },
) => {
    const scale = Math.min(maximum.width / size.width, maximum.height / size.height);

    return { width: size.width * scale, height: size.height * scale };
};
