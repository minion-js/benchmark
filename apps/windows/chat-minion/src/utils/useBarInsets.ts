import { useSystemMetrics } from 'minion-js';
import { useRef } from 'react';

// the system bars hide during a full-screen video, the conversation below keeps its place
export const useBarInsets = () => {
    const { safeAreaInsets, navigationBarVisible } = useSystemMetrics();
    const lastInsets = useRef(safeAreaInsets);

    if (navigationBarVisible) lastInsets.current = safeAreaInsets;

    return lastInsets.current;
};
