import { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Portal } from 'react-native-teleport';
import VideoPlayer, { type VideoRef, ViewType } from 'react-native-video';

import { mediaUrl, type VideoMessage } from '../utils/data';
import { fit } from '../utils/fit';
import { formatDuration, formatTime } from '../utils/format';
import { FILL, measure, type Rect, type ViewRef } from '../utils/layout';
import { MEDIA_SIZE } from '../utils/metrics';
import { MAX_VOLUME } from '../utils/sound';
import { useTheme } from '../utils/theme';
import { FullscreenVideo, VIDEO_HOST } from './FullscreenVideo';
import { Icon } from './Icon';
import { MediaImage } from './MediaImage';
import { MediaPill } from './MediaPill';

export const OVERLAY_HOST = 'conversation-overlay';

const FULLSCREEN_VOLUME = 0.5;

type VideoBubbleProps = {
    message: VideoMessage;
    isPlaying: boolean;
    // the seconds at which the videos of this chat stopped, for rows that come back
    positions: Map<number, number>;
    onExpand: (id: number) => void;
    onCollapse: () => void;
};

export const VideoBubble = ({
    message,
    isPlaying,
    positions,
    onExpand,
    onCollapse,
}: VideoBubbleProps) => {
    const { colors } = useTheme();
    const { id, video, time } = message;
    const place = useRef<ViewRef>(null);
    const player = useRef<VideoRef>(null);
    const [wasStarted, setWasStarted] = useState(false);
    const [hasFrame, setHasFrame] = useState(false);
    const [origin, setOrigin] = useState<Rect>();
    const [position, setPosition] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [hasSound, setHasSound] = useState(false);
    const isExpanded = origin !== undefined;
    const source = useMemo(
        () => ({ uri: mediaUrl(video.file), startPosition: (positions.get(id) ?? 0) * 1000 }),
        [video.file, positions, id],
    );

    if (isPlaying && !wasStarted) setWasStarted(true);

    const handlePress = async () => {
        const rect = await measure(place.current!);

        onExpand(id);
        setPosition(positions.get(id) ?? 0);
        setIsPaused(false);
        setHasSound(true);
        setOrigin(rect);
    };

    const handleSeek = (target: number) => {
        setPosition(target);
        player.current?.seek(target);
    };

    const handleClose = () => {
        setHasSound(false);
        setIsPaused(false);
    };

    const handleClosed = () => {
        setOrigin(undefined);
        onCollapse();
    };

    const poster = <MediaImage file={video.poster} resizeMode='cover' style={FILL} />;

    return (
        <Pressable
            ref={place}
            accessibilityLabel='Video'
            onPress={() => void handlePress()}
            style={{
                ...fit(video, MEDIA_SIZE),
                borderRadius: 14,
                overflow: 'hidden',
                backgroundColor: colors.placeholder,
            }}
        >
            {(isExpanded || !hasFrame) && poster}
            {wasStarted && (
                <Portal hostName={isExpanded ? VIDEO_HOST : undefined} style={FILL}>
                    <View pointerEvents='none' style={FILL}>
                        <VideoPlayer
                            ref={player}
                            source={source}
                            viewType={ViewType.TEXTURE}
                            resizeMode='cover'
                            shutterColor='transparent'
                            repeat
                            paused={!isPlaying || isPaused}
                            muted={!hasSound || MAX_VOLUME === 0}
                            volume={hasSound ? FULLSCREEN_VOLUME * MAX_VOLUME : 0}
                            disableFocus={!hasSound || MAX_VOLUME === 0}
                            progressUpdateInterval={250}
                            onReadyForDisplay={() => setHasFrame(true)}
                            onProgress={({ currentTime }) => {
                                positions.set(id, currentTime);

                                if (isExpanded) setPosition(currentTime);
                            }}
                            style={FILL}
                        />
                        {isExpanded && !hasFrame && poster}
                    </View>
                </Portal>
            )}
            <MediaPill side='left' text={formatDuration(video.seconds)}>
                <Icon name='muted' size={14} color='#FFFFFF' />
            </MediaPill>
            <MediaPill side='right' text={formatTime(time)} />
            {isExpanded && (
                <Portal hostName={OVERLAY_HOST}>
                    <FullscreenVideo
                        video={video}
                        origin={origin}
                        position={position}
                        isPaused={isPaused}
                        onPausedChange={setIsPaused}
                        onSeek={handleSeek}
                        onClose={handleClose}
                        onClosed={handleClosed}
                    />
                </Portal>
            )}
        </Pressable>
    );
};
