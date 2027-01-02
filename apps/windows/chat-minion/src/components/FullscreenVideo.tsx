import { Image, useMinionApp, VideoView, View } from 'minion-js';
import { useKeyboardShortcut } from 'minion-js/keyboard';
import type { VideoPlayer } from 'minion-js/video';
import type { WindowRect } from 'minion-js/window';
import { useEffect, useRef, useState } from 'react';

import { mediaUrl, type Video } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { formatDuration } from '../utils/format.ts';
import { MEDIA_SIZE } from '../utils/metrics.ts';
import { MAX_VOLUME } from '../utils/sound.ts';
import { AppText } from './AppText.tsx';
import { ExpandingMedia } from './ExpandingMedia.tsx';
import { IconButton } from './IconButton.tsx';
import { Track } from './Track.tsx';

const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 } as const;
const CONTROLS_DELAY = 2000;
const SEEK_SECONDS = 10;
const VOLUME_STEP = 0.1;

type FullscreenVideoProps = {
    video: Video;
    player: VideoPlayer;
    origin: WindowRect | null;
    onClosed: () => void;
};

export const FullscreenVideo = ({ video, player, origin, onClosed }: FullscreenVideoProps) => {
    const { window } = useMinionApp();
    const [isOpen, setIsOpen] = useState(true);
    const [areControlsShown, setAreControlsShown] = useState(false);
    const [state, setState] = useState(player.state);
    const [volume, setVolume] = useState(0.5);
    const [isMuted, setIsMuted] = useState(false);
    const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => player.on('state', setState), [player]);
    useEffect(() => () => clearTimeout(hideTimer.current), []);

    useEffect(() => {
        void player.setVolume(isOpen && !isMuted ? volume * MAX_VOLUME : 0);
    }, [player, isOpen, isMuted, volume]);

    const showControls = () => {
        clearTimeout(hideTimer.current);
        setAreControlsShown(true);
        hideTimer.current = setTimeout(() => setAreControlsShown(false), CONTROLS_DELAY);
    };

    const togglePlaying = () => void (state.playWhenReady ? player.pause() : player.play());
    const seekTo = (position: number) =>
        void player.seekTo(Math.min(video.seconds, Math.max(0, position)));

    const changeVolume = (value: number) => {
        setIsMuted(false);
        setVolume(Math.min(1, Math.max(0, value)));
    };

    const close = () => {
        setAreControlsShown(false);
        setIsOpen(false);
    };

    useKeyboardShortcut('Space', togglePlaying);
    useKeyboardShortcut('ArrowRight', () => seekTo(player.state.position + SEEK_SECONDS));
    useKeyboardShortcut('ArrowLeft', () => seekTo(player.state.position - SEEK_SECONDS));
    useKeyboardShortcut('ArrowUp', () => changeVolume(volume + VOLUME_STEP), { repeat: true });
    useKeyboardShortcut('ArrowDown', () => changeVolume(volume - VOLUME_STEP), { repeat: true });
    useKeyboardShortcut('M', () => setIsMuted((value) => !value));
    useKeyboardShortcut('Escape', close);

    return (
        <ExpandingMedia
            origin={origin}
            media={video}
            open={isOpen}
            onClosed={onClosed}
            controls={
                <View
                    onPointerMove={showControls}
                    onPress={showControls}
                    style={[FILL, { justifyContent: 'flex-end' }]}
                >
                    {areControlsShown && (
                        <View
                            onPress={showControls}
                            style={{
                                height: 72,
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingHorizontal: 16,
                                gap: 12,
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
                                icon={isMuted ? 'mdi:volume-off' : 'mdi:volume-high'}
                                label={isMuted ? 'Unmute' : 'Mute'}
                                color='#FFFFFF'
                                onPress={() => setIsMuted((value) => !value)}
                            />
                            <Track
                                label='Volume'
                                value={isMuted ? 0 : volume}
                                width={80}
                                onChange={changeVolume}
                            />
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
            {/* the poster of the message is decoded, the one in full size can still come */}
            {[fit(video, MEDIA_SIZE), video].map(({ width, height }) => (
                <Image
                    key={width}
                    source={mediaUrl(video.poster)}
                    style={{
                        position: 'absolute',
                        left: (window.width - width) / 2,
                        top: (window.height - height) / 2,
                        width,
                        height,
                        transform: [{ scale: fit(video, window).width / width }],
                    }}
                />
            ))}
            <VideoView
                player={player}
                controls={false}
                contentFit='contain'
                pointerEvents='none'
                style={FILL}
            />
        </ExpandingMedia>
    );
};
