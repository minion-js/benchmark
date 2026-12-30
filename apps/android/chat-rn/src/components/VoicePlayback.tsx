import { useRef } from 'react';
import { cancelAnimation, Easing, withTiming } from 'react-native-reanimated';
import Video, { type VideoRef } from 'react-native-video';

import { mediaUrl, type VoiceMessage } from '../utils/data';
import { MAX_VOLUME } from '../utils/sound';
import type { VoicePlayer } from '../utils/useVoicePlayer';

type VoicePlaybackProps = { message: VoiceMessage; voice: VoicePlayer };

// lies outside of the list, so that a message plays on when its row is gone
export const VoicePlayback = ({ message, voice }: VoicePlaybackProps) => {
    const player = useRef<VideoRef>(null);
    const duration = useRef(message.voice.seconds);
    const { isPlaying, progress, stop } = voice;

    const handleStateChange = async (isRunning: boolean) => {
        const position = await player.current?.getCurrentPosition();

        if (position === undefined) return;

        cancelAnimation(progress);
        progress.value = position / duration.current;

        // moves the edge in every frame between two reports of the player
        if (isRunning) {
            progress.value = withTiming(1, {
                duration: (duration.current - position) * 1000,
                easing: Easing.linear,
            });
        }
    };

    return (
        <Video
            ref={player}
            source={{ uri: mediaUrl(message.voice.file) }}
            paused={!isPlaying}
            volume={MAX_VOLUME}
            muted={MAX_VOLUME === 0}
            disableFocus={MAX_VOLUME === 0}
            onLoad={(event) => {
                duration.current = event.duration;
            }}
            onPlaybackStateChanged={(event) => void handleStateChange(event.isPlaying)}
            onEnd={stop}
            style={{ position: 'absolute', width: 0, height: 0 }}
        />
    );
};
