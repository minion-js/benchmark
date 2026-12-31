import { useMinionApp, useSystemMetrics } from 'minion-js';
import { useRef } from 'react';

// the system bars hide during a full-screen video, the conversation below keeps its place
export const useBarInsets = () => {
    const { safeArea } = useMinionApp();
    const { navigationBarVisible } = useSystemMetrics();
    const lastInsets = useRef(safeArea);

    if (navigationBarVisible) lastInsets.current = safeArea;

    return lastInsets.current;
};
