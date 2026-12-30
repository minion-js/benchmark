import { type MediaPlayer, VideoView } from 'app-chatkit';
import { TapGestureRecognizer, View } from 'nitro-ui-renderer';
import { useEffect, useRef, useState } from 'react';

import fullscreenExit from '../assets/fullscreen-exit.svg';
import pause from '../assets/pause.svg';
import play from '../assets/play.svg';
import type { Video } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { formatDuration } from '../utils/format.ts';
import { FILL } from '../utils/metrics.ts';
import { platform } from '../utils/platform.ts';
import { MAX_VOLUME } from '../utils/sound.ts';
import { useTheme } from '../utils/theme.ts';
import { useDismiss } from '../utils/useDismiss.ts';
import { useWindowSize } from '../utils/useWindowSize.ts';
import { AppText } from './AppText.tsx';
import { ExpandingMedia, type Place } from './ExpandingMedia.tsx';
import { IconButton } from './IconButton.tsx';
import { Touchable } from './Touchable.tsx';
import { Track } from './Track.tsx';

const CONTROLS_DELAY = 2000;
const POSITION_INTERVAL = 250;
const SEEK_SECONDS = 10;
const VOLUME = 0.5;

type FullscreenVideoProps = {
    video: Video;
    player: MediaPlayer;
    origin: Place | undefined;
    onClosed: () => void;
};

export const FullscreenVideo = ({ video, player, origin, onClosed }: FullscreenVideoProps) => {
    const { isDark } = useTheme();
    const window = useWindowSize();
    const [isOpen, setIsOpen] = useState(true);
    const [areControlsShown, setAreControlsShown] = useState(false);
    const [state, setState] = useState({ position: player.position, isPlaying: true });
    const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

    const updateState = () =>
        setState({ position: player.position, isPlaying: player.playWhenReady });

    useEffect(() => {
        platform.setBars(true, true);

        return () => {
            clearTimeout(hideTimer.current);
            platform.setBars(isDark, false);
        };
    }, [isDark]);

    useEffect(() => {
        player.volume = isOpen ? VOLUME * MAX_VOLUME : 0;
    }, [player, isOpen]);

    useEffect(() => {
        if (!areControlsShown) return;

        const timer = setInterval(updateState, POSITION_INTERVAL);

        return () => clearInterval(timer);
    }, [player, areControlsShown]);

    const showControls = () => {
        clearTimeout(hideTimer.current);
        updateState();
        setAreControlsShown(true);
        hideTimer.current = setTimeout(() => setAreControlsShown(false), CONTROLS_DELAY);
    };

    const togglePlaying = () => {
        if (player.playWhenReady) player.pause();
        else player.play();

        showControls();
    };

    const seekTo = (position: number) => {
        player.seekTo(Math.min(video.seconds, Math.max(0, position)));
        showControls();
    };

    const handleDoubleTap = (x: number) => {
        if (x < window.width / 3) seekTo(player.position - SEEK_SECONDS);
        else if (x > (window.width * 2) / 3) seekTo(player.position + SEEK_SECONDS);
    };

    const close = () => {
        setAreControlsShown(false);
        setIsOpen(false);
    };

    const handlers = useRef({ showControls, handleDoubleTap });

    handlers.current = { showControls, handleDoubleTap };

    const [gestures] = useState(() => {
        const tap = new TapGestureRecognizer();
        const doubleTap = new TapGestureRecognizer();

        tap.onTap = () => handlers.current.showControls();
        doubleTap.numberOfTapsRequired = 2;
        doubleTap.onTap = (recognizer, view) =>
            handlers.current.handleDoubleTap(recognizer.location(view).x);

        return [tap, doubleTap];
    });

    useDismiss(close);

    return (
        <ExpandingMedia
            origin={origin}
            media={video}
            open={isOpen}
            onClosed={onClosed}
            controls={
                <View
                    gestureRecognizers={gestures}
                    layout={{ ...FILL, justifyContent: 'flex-end' }}
                >
                    {areControlsShown && (
                        <Touchable
                            onPress={showControls}
                            layout={{
                                height: 72,
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingHorizontal: 8,
                                gap: 8,
                            }}
                            style={{ background: '#00000099' }}
                        >
                            <IconButton
                                icon={state.isPlaying ? pause : play}
                                color='#FFFFFF'
                                onPress={togglePlaying}
                            />
                            <AppText
                                variant='small'
                                text={formatDuration(state.position)}
                                color='#FFFFFF'
                            />
                            <Track
                                value={Math.min(1, state.position / video.seconds)}
                                onChange={(value) => seekTo(value * video.seconds)}
                            />
                            <AppText
                                variant='small'
                                text={formatDuration(video.seconds)}
                                color='#FFFFFF'
                            />
                            <IconButton icon={fullscreenExit} color='#FFFFFF' onPress={close} />
                        </Touchable>
                    )}
                </View>
            }
        >
            <View layout={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <VideoView player={player} layout={fit(video, window)} />
            </View>
        </ExpandingMedia>
    );
};
