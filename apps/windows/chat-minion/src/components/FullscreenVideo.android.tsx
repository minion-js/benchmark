import { useMinionApp, View } from 'minion-js';
import { NavigationBar } from 'minion-js/navigation-bar';
import { StatusBar } from 'minion-js/status-bar';
import type { VideoPlayer } from 'minion-js/video';
import type { WindowRect } from 'minion-js/window';
import { useEffect, useRef, useState } from 'react';

import type { Video } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { formatDuration } from '../utils/format.ts';
import { MAX_VOLUME } from '../utils/sound.ts';
import { useDismiss } from '../utils/useDismiss.ts';
import { useMediaArea } from '../utils/useMediaArea.ts';
import { AppText } from './AppText.tsx';
import { ExpandingMedia } from './ExpandingMedia.tsx';
import { IconButton } from './IconButton.tsx';
import { Track } from './Track.tsx';
import { VideoSurface } from './VideoSurface.tsx';

const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 } as const;
const CONTROLS_DELAY = 2000;
const SEEK_SECONDS = 10;
const VOLUME = 0.5;

type FullscreenVideoProps = {
    video: Video;
    player: VideoPlayer;
    origin: WindowRect | null;
    onClosed: () => void;
};

export const FullscreenVideo = ({ video, player, origin, onClosed }: FullscreenVideoProps) => {
    const { safeArea, window } = useMinionApp();
    const area = useMediaArea();
    const [isOpen, setIsOpen] = useState(true);
    const [areControlsShown, setAreControlsShown] = useState(false);
    const [state, setState] = useState(player.state);
    const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => player.on('state', setState), [player]);
    useEffect(() => () => clearTimeout(hideTimer.current), []);

    useEffect(() => {
        void player.setVolume(isOpen ? VOLUME * MAX_VOLUME : 0);
    }, [player, isOpen]);

    const showControls = () => {
        clearTimeout(hideTimer.current);
        setAreControlsShown(true);
        hideTimer.current = setTimeout(() => setAreControlsShown(false), CONTROLS_DELAY);
    };

    const togglePlaying = () => {
        showControls();
        void (state.playWhenReady ? player.pause() : player.play());
    };

    const seekTo = (position: number) => {
        showControls();
        void player.seekTo(Math.min(video.seconds, Math.max(0, position)));
    };

    const handleDoubleTap = (x: number) => {
        if (x < window.width / 3) seekTo(player.state.position - SEEK_SECONDS);
        else if (x > (window.width * 2) / 3) seekTo(player.state.position + SEEK_SECONDS);
    };

    const close = () => {
        setAreControlsShown(false);
        setIsOpen(false);
    };

    useDismiss(close);

    return (
        <ExpandingMedia
            origin={origin}
            media={video}
            open={isOpen}
            onClosed={onClosed}
            controls={
                <View
                    onPress={showControls}
                    onDoubleClick={({ x }) => handleDoubleTap(x)}
                    style={[FILL, { justifyContent: 'flex-end' }]}
                >
                    {areControlsShown && (
                        <View
                            onPress={showControls}
                            style={{
                                height: 72,
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingLeft: 8 + safeArea.left,
                                paddingRight: 8 + safeArea.right,
                                gap: 8,
                                backgroundColor: '#00000099',
                            }}
                        >
                            <IconButton
                                icon={state.playWhenReady ? 'mdi:pause' : 'mdi:play'}
                                label={state.playWhenReady ? 'Pause' : 'Play'}
                                color='#FFFFFF'
                                onPress={togglePlaying}
                            />
                            <AppText variant='small' style={{ color: '#FFFFFF' }}>
                                {formatDuration(state.position)}
                            </AppText>
                            <Track
                                label='Position'
                                value={state.position / video.seconds}
                                onChange={(value) => seekTo(value * video.seconds)}
                            />
                            <AppText variant='small' style={{ color: '#FFFFFF' }}>
                                {formatDuration(video.seconds)}
                            </AppText>
                            <IconButton
                                icon='mdi:fullscreen-exit'
                                label='Leave full screen'
                                color='#FFFFFF'
                                onPress={close}
                            />
                        </View>
                    )}
                </View>
            }
        >
            <StatusBar hidden />
            <NavigationBar hidden />
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <View style={fit(video, area)}>
                    <VideoSurface video={video} player={player} fit='contain' />
                </View>
            </View>
        </ExpandingMedia>
    );
};
