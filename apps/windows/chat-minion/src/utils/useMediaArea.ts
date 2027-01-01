import { useMinionApp } from 'minion-js';

// media stays in the middle of the window and clear of a camera cutout at either side
export const useMediaArea = () => {
    const { safeArea, window } = useMinionApp();

    return {
        width: window.width - 2 * Math.max(safeArea.left, safeArea.right),
        height: window.height,
    };
};
