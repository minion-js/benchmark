import {
    type AnchorHandle,
    Iconify,
    Image,
    Pressable,
    VideoView,
    type WindowRect,
} from 'minion-js';
import { createVideoPlayer, type VideoPlayer } from 'minion-js/video';
import { setWindowFullscreen } from 'minion-js/window';
import { useEffect, useState } from 'react';

import { mediaUrl, type VideoMessage } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { formatDuration, formatTime } from '../utils/format.ts';
import { useTheme } from '../utils/theme.ts';
import { FullscreenVideo } from './FullscreenVideo.tsx';
import { MediaPill } from './MediaPill.tsx';

export const MEDIA_SIZE = { width: 320, height: 320 };

const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 } as const;

type VideoBubbleProps = {
    message: VideoMessage;
    anchor: AnchorHandle;
    playing: boolean;
    // the seconds at which the videos of this chat stopped, for rows that come back
    positions: Map<number, number>;
    onExpand: (id: number) => void;
    onCollapse: () => void;
};

export const VideoBubble = ({
    message,
    anchor,
    playing,
    positions,
    onExpand,
    onCollapse,
}: VideoBubbleProps) => {
    const { colors } = useTheme();
    const { id, video, time } = message;
    const [wasStarted, setWasStarted] = useState(false);
    const [player, setPlayer] = useState<VideoPlayer>();
    const [isExpanded, setIsExpanded] = useState(false);
    const [origin, setOrigin] = useState<WindowRect | null>();

    if (playing && !wasStarted) setWasStarted(true);

    useEffect(() => {
        if (!wasStarted) return;

        const created = createVideoPlayer({
            items: [{ uri: mediaUrl(video.file) }],
            loop: true,
            volume: 0,
            audioFocus: false,
            mediaSession: false,
            progressInterval: 250,
        });

        void created.then(async (value) => {
            const position = positions.get(id);

            if (position) await value.seekTo(position);

            setPlayer(value);
        });

        return () => {
            void created.then((value) => {
                positions.set(id, value.state.position);

                return value.release();
            });
        };
    }, [wasStarted, video.file, positions, id]);

    useEffect(() => {
        if (player) void (playing ? player.play() : player.pause());
    }, [player, playing]);

    useEffect(() => {
        if (!isExpanded || !player) return;

        void setWindowFullscreen(true).then(() => setOrigin(anchor.measureInWindow()));
    }, [isExpanded, player, anchor]);

    const handlePress = () => {
        onExpand(id);
        setIsExpanded(true);
    };

    const handleClosed = () => {
        setOrigin(undefined);
        setIsExpanded(false);
        void player!.play();
        void setWindowFullscreen(false).then(onCollapse);
    };

    const isFullscreen = origin !== undefined;

    return (
        <Pressable
            accessibilityLabel='Video'
            onPress={handlePress}
            style={{
                ...fit(video, MEDIA_SIZE),
                borderRadius: 14,
                overflow: 'hidden',
                backgroundColor: colors.placeholder,
            }}
        >
            <Image source={mediaUrl(video.poster)} style={FILL} />
            {player && !isFullscreen && (
                <VideoView
                    player={player}
                    nativeControls={false}
                    contentFit='cover'
                    pointerEvents='none'
                    style={FILL}
                />
            )}
            <MediaPill side='left' text={formatDuration(video.seconds)}>
                <Iconify icon='mdi:volume-off' size={14} color='#FFFFFF' />
            </MediaPill>
            <MediaPill side='right' text={formatTime(time)} />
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
