import { type AnchorHandle, Iconify, Image, Pressable } from 'minion-js';
import { video as videoModule, type VideoPlayer } from 'minion-js/video';
import type { WindowRect } from 'minion-js/window';
import { useEffect, useState } from 'react';

import { mediaUrl, type VideoMessage } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { formatDuration, formatTime } from '../utils/format.ts';
import { setFullscreen } from '../utils/fullscreen.ts';
import { MEDIA_SIZE } from '../utils/metrics.ts';
import { useTheme } from '../utils/theme.ts';
import { FullscreenVideo } from './FullscreenVideo.tsx';
import { MediaPill } from './MediaPill.tsx';
import { VideoSurface } from './VideoSurface.tsx';

type VideoBubbleProps = {
    message: VideoMessage;
    anchor: AnchorHandle;
    playing: boolean;
    // has a player, a video that is far out of view gives it back
    loaded: boolean;
    // the seconds at which the videos of this chat stopped, for videos that come back
    positions: Map<number, number>;
    onExpand: (id: number) => void;
    onCollapse: () => void;
};

export const VideoBubble = ({
    message,
    anchor,
    playing,
    loaded,
    positions,
    onExpand,
    onCollapse,
}: VideoBubbleProps) => {
    const { colors } = useTheme();
    const { id, video, time } = message;
    const [player, setPlayer] = useState<VideoPlayer>();
    const [isPressed, setIsPressed] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [origin, setOrigin] = useState<WindowRect | null>();

    useEffect(() => {
        if (!loaded) return;

        const created = videoModule
            .createPlayer({
                items: [{ uri: mediaUrl(video.file) }],
                loop: true,
                volume: 0,
                audioFocus: false,
                mediaSession: false,
                progressInterval: 250,
            })
            .then(async (value) => {
                const position = positions.get(id);

                if (position) await value.seekTo(position);

                return value;
            });

        void created.then(setPlayer);

        return () => {
            void created.then((value) => {
                setPlayer(undefined);
                positions.set(id, value.state.position);

                return value.close();
            });
        };
    }, [loaded, video.file, positions, id]);

    useEffect(() => {
        if (player) void (playing ? player.play() : player.pause());
    }, [player, playing]);

    useEffect(() => {
        if (!isExpanded || !player) return;

        void setFullscreen(true).then(() => setOrigin(anchor.measureInWindow()));
    }, [isExpanded, player, anchor]);

    const handlePress = () => {
        onExpand(id);
        setIsExpanded(true);
    };

    const handleClosed = () => {
        setOrigin(undefined);
        setIsExpanded(false);
        void player!.play();
        void setFullscreen(false).then(onCollapse);
    };

    const isFullscreen = origin !== undefined;

    return (
        <Pressable
            accessibilityLabel='Video'
            onPressIn={() => setIsPressed(true)}
            onPressOut={() => setIsPressed(false)}
            onPress={handlePress}
            style={{
                ...fit(video, MEDIA_SIZE),
                borderRadius: 14,
                overflow: 'hidden',
                backgroundColor: colors.placeholder,
            }}
        >
            <VideoSurface video={video} player={isFullscreen ? undefined : player} fit='cover'>
                <MediaPill side='left' text={formatDuration(video.seconds)}>
                    <Iconify icon='mdi:volume-off' size={14} color='#FFFFFF' />
                </MediaPill>
                <MediaPill side='right' text={formatTime(time)} />
            </VideoSurface>
            {/* the poster of the full screen, so that it is sharp before it has grown */}
            {(isPressed || isExpanded) && !isFullscreen && (
                <Image
                    source={mediaUrl(video.poster)}
                    prepareOnly
                    style={{ position: 'absolute', width: video.width, height: video.height }}
                />
            )}
            {player && isFullscreen && (
                <FullscreenVideo
                    video={video}
                    player={player}
                    origin={origin}
                    onClosed={handleClosed}
                />
            )}
        </Pressable>
    );
};
