import { useCallback, useMemo, useState } from 'react';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';

import type { VoiceMessage } from './data';

export type VoicePlayer = {
    message: VoiceMessage | undefined;
    isPlaying: boolean;
    // the played share of the message, 0 to 1
    progress: SharedValue<number>;
    toggle: (message: VoiceMessage) => void;
    stop: () => void;
};

export const useVoicePlayer = (): VoicePlayer => {
    const [message, setMessage] = useState<VoiceMessage>();
    const [isPlaying, setIsPlaying] = useState(false);
    const progress = useSharedValue(0);

    const toggle = useCallback(
        (pressed: VoiceMessage) => {
            if (pressed.id === message?.id) {
                setIsPlaying((current) => !current);

                return;
            }

            progress.value = 0;
            setMessage(pressed);
            setIsPlaying(true);
        },
        [message, progress],
    );

    const stop = useCallback(() => {
        progress.value = 0;
        setMessage(undefined);
        setIsPlaying(false);
    }, [progress]);

    return useMemo(
        () => ({ message, isPlaying, progress, toggle, stop }),
        [message, isPlaying, progress, toggle, stop],
    );
};
