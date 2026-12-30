import { type AudioPlayer, createAudioPlayer } from 'minion-js/audio';
import { cancelAnimation, type SharedValue, useSharedValue, withTiming } from 'minion-js/motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { mediaUrl, type VoiceMessage } from './data.ts';
import { MAX_VOLUME } from './sound.ts';

export type VoicePlayer = {
    messageId: number | undefined;
    playing: boolean;
    // the played share of the message, 0 to 1
    progress: SharedValue;
    toggle: (message: VoiceMessage) => void;
};

export const useVoicePlayer = (): VoicePlayer => {
    const [messageId, setMessageId] = useState<number>();
    const [isPlaying, setIsPlaying] = useState(false);
    const progress = useSharedValue(0);
    const current = useRef<{ id: number; player: AudioPlayer }>(undefined);

    const stop = useCallback(() => {
        current.current?.player.remove();
        current.current = undefined;
    }, []);

    useEffect(() => stop, [stop]);

    const start = useCallback(
        ({ id, voice }: VoiceMessage) => {
            const player = createAudioPlayer(mediaUrl(voice.file));
            let wasPlaying = false;

            player.volume = MAX_VOLUME;

            stop();
            current.current = { id, player };
            progress.value = 0;
            setMessageId(id);
            setIsPlaying(true);

            player.addListener('playbackStatusUpdate', (status) => {
                if (current.current?.player !== player) return;

                if (status.didJustFinish) {
                    stop();
                    progress.value = 0;
                    setMessageId(undefined);
                    setIsPlaying(false);

                    return;
                }

                const { currentTime, duration } = status;
                // the first reports can come before the length is known
                const isRunning = status.playing && duration > 0;

                if (isRunning === wasPlaying) return;

                wasPlaying = isRunning;

                // the native timing moves the edge in every frame between two reports
                if (isRunning) {
                    progress.value = currentTime / duration;
                    progress.value = withTiming(1, { duration: (duration - currentTime) * 1000 });
                } else {
                    cancelAnimation(progress);
                    progress.value = currentTime / duration;
                }
            });
            player.play();
        },
        [progress, stop],
    );

    const toggle = useCallback(
        (message: VoiceMessage) => {
            const active = current.current;

            if (active?.id !== message.id) {
                start(message);

                return;
            }

            if (active.player.playing) active.player.pause();
            else active.player.play();

            setIsPlaying(!active.player.playing);
        },
        [start],
    );

    return useMemo(
        () => ({ messageId, playing: isPlaying, progress, toggle }),
        [messageId, isPlaying, progress, toggle],
    );
};
