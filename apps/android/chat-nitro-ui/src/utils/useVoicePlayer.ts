import { MediaPlayer } from 'app-chatkit';
import { useCallback, useEffect, useRef, useState } from 'react';

import { mediaUrl, type VoiceMessage } from './data.ts';
import { MAX_VOLUME } from './sound.ts';

export const useVoicePlayer = () => {
    const [current, setCurrent] = useState<{ id: number; player: MediaPlayer }>();
    const [isPlaying, setIsPlaying] = useState(false);
    const active = useRef(current);

    const select = useCallback((next: typeof current) => {
        active.current?.player.release();
        active.current = next;
        setCurrent(next);
        setIsPlaying(next !== undefined);
    }, []);

    useEffect(() => () => active.current?.player.release(), []);

    const toggle = useCallback(
        ({ id, voice }: VoiceMessage) => {
            if (active.current?.id !== id) {
                const player = new MediaPlayer(mediaUrl(voice.file), false, MAX_VOLUME);

                player.setOnEnded(() => select(undefined));
                player.play();
                select({ id, player });

                return;
            }

            const { player } = active.current;

            if (player.playWhenReady) player.pause();
            else player.play();

            setIsPlaying(player.playWhenReady);
        },
        [select],
    );

    return { id: current?.id, player: current?.player, isPlaying, toggle };
};
