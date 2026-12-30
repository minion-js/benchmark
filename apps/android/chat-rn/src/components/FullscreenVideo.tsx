import { useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, Pressable, View } from 'react-native';
import { useSafeAreaFrame } from 'react-native-safe-area-context';
import { PortalHost } from 'react-native-teleport';

import type { Video } from '../utils/data';
import { fit } from '../utils/fit';
import { formatDuration } from '../utils/format';
import { FILL, type Rect } from '../utils/layout';
import { useDismiss } from '../utils/useDismiss';
import { AppText } from './AppText';
import { ExpandingMedia } from './ExpandingMedia';
import { IconButton } from './IconButton';
import { OverlayBars } from './OverlayBars';
import { Track } from './Track';

export const VIDEO_HOST = 'fullscreen-video';

const CONTROLS_DELAY = 2000;
const DOUBLE_TAP_DELAY = 300;
const SEEK_SECONDS = 10;

type FullscreenVideoProps = {
    video: Video;
    origin: Rect;
    position: number;
    isPaused: boolean;
    onPausedChange: (isPaused: boolean) => void;
    onSeek: (position: number) => void;
    // the way back begins, the video loses its sound
    onClose: () => void;
    onClosed: () => void;
};

export const FullscreenVideo = ({
    video,
    origin,
    position,
    isPaused,
    onPausedChange,
    onSeek,
    onClose,
    onClosed,
}: FullscreenVideoProps) => {
    const window = useSafeAreaFrame();
    const [isOpen, setIsOpen] = useState(true);
    const [areControlsShown, setAreControlsShown] = useState(false);
    const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const lastTap = useRef(-Infinity);

    useEffect(() => () => clearTimeout(hideTimer.current), []);

    const showControls = () => {
        clearTimeout(hideTimer.current);
        setAreControlsShown(true);
        hideTimer.current = setTimeout(() => setAreControlsShown(false), CONTROLS_DELAY);
    };

    const seekTo = (target: number) => {
        showControls();
        onSeek(Math.min(video.seconds, Math.max(0, target)));
    };

    const handleTap = ({ nativeEvent: { pageX, timestamp } }: GestureResponderEvent) => {
        const isDoubleTap = timestamp - lastTap.current < DOUBLE_TAP_DELAY;

        lastTap.current = isDoubleTap ? -Infinity : timestamp;
        showControls();

        if (!isDoubleTap) return;

        if (pageX < window.width / 3) seekTo(position - SEEK_SECONDS);
        else if (pageX > (window.width * 2) / 3) seekTo(position + SEEK_SECONDS);
    };

    const close = () => {
        setAreControlsShown(false);
        setIsOpen(false);
        onClose();
    };

    useDismiss(close);

    return (
        <ExpandingMedia
            origin={origin}
            media={video}
            isOpen={isOpen}
            onClosed={onClosed}
            controls={
                <Pressable
                    accessible={false}
                    onPress={handleTap}
                    style={[FILL, { justifyContent: 'flex-end' }]}
                >
                    {areControlsShown && (
                        <Pressable
                            accessible={false}
                            onPress={showControls}
                            style={{
                                height: 72,
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingHorizontal: 8,
                                gap: 8,
                                backgroundColor: '#00000099',
                            }}
                        >
                            <IconButton
                                icon={isPaused ? 'play' : 'pause'}
                                label={isPaused ? 'Play' : 'Pause'}
                                color='#FFFFFF'
                                onPress={() => {
                                    showControls();
                                    onPausedChange(!isPaused);
                                }}
                            />
                            <AppText variant='small' style={{ color: '#FFFFFF' }}>
                                {formatDuration(position)}
                            </AppText>
                            <Track
                                label='Position'
                                value={position / video.seconds}
                                onChange={(value) => seekTo(value * video.seconds)}
                            />
                            <AppText variant='small' style={{ color: '#FFFFFF' }}>
                                {formatDuration(video.seconds)}
                            </AppText>
                            <IconButton
                                icon='leaveFullscreen'
                                label='Leave full screen'
                                color='#FFFFFF'
                                onPress={close}
                            />
                        </Pressable>
                    )}
                </Pressable>
            }
        >
            <OverlayBars isHidden />
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <PortalHost name={VIDEO_HOST} style={fit(video, window)} />
            </View>
        </ExpandingMedia>
    );
};
