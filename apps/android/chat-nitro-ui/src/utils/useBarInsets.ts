import { useSafeAreaInsets } from 'nitro-ui-renderer';
import { useRef } from 'react';

// the system bars hide during a full-screen video, the conversation below keeps its place
export const useBarInsets = () => {
    const insets = useSafeAreaInsets();
    const lastInsets = useRef(insets);

    if (insets.top > 0) lastInsets.current = insets;

    return lastInsets.current;
};
