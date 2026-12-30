import { VolumeX } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { VideoMessage } from '../../types';
import { mediaUrl } from '../../utils/data';
import { mediaSizeOf } from '../../utils/messageLayout';
import { CURVE, fitSize, OPEN_MS, toTransform } from '../../utils/motion';
import { formatDuration, formatTime } from '../../utils/time';
import type { VideoHandle } from '../../utils/videoPlayback';
import { RemoteImage } from '../RemoteImage';
import { useListActions } from './listContext';
import { VideoControls } from './VideoControls';

const START_VOLUME = 0.5;

const waitForWidth = async (width: number) => {
    while (innerWidth !== width) {
        await new Promise((resolve) => addEventListener('resize', resolve, { once: true }));
    }
};

export const VideoContent = ({ message, index }: { message: VideoMessage; index: number }) => {
    const { playback, setFullScreenIndex } = useListActions();
    const box = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const video = useRef<HTMLVideoElement>(null);
    const handle = useRef<VideoHandle>(null);
    const isMoving = useRef(false);
    const source = useRef<DOMRect>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [hasStarted, setHasStarted] = useState(false);
    const [hasFrame, setHasFrame] = useState(false);
    const [view, setView] = useState<'list' | 'moving' | 'full'>('list');
    const { file, poster, seconds } = message.video;

    useEffect(() => {
        handle.current = {
            box: box.current!,
            setPlaying: (value) => {
                setIsPlaying(value);

                if (value) setHasStarted(true);
            },
        };

        return playback.register(handle.current);
    }, [playback]);

    useLayoutEffect(() => {
        if (!hasStarted) return;

        const element = video.current!;
        element.currentTime = playback.positions.get(message.id) ?? 0;
        element.requestVideoFrameCallback(() => setHasFrame(true));

        return () => {
            playback.positions.set(message.id, element.currentTime);
            element.removeAttribute('src');
            element.load();
        };
    }, [hasStarted, message.id, playback]);

    useLayoutEffect(() => {
        if (isPlaying) video.current!.play().catch(() => null);
        else video.current?.pause();
    }, [isPlaying]);

    const moveVideo = async (from: DOMRect, direction: PlaybackDirection) => {
        const element = video.current!;
        const size = fitSize(message.video, { width: innerWidth, height: innerHeight });
        const to = new DOMRect(
            (innerWidth - size.width) / 2,
            (innerHeight - size.height) / 2,
            size.width,
            size.height,
        );
        await element.animate(
            { transform: [toTransform(from, to), 'none'] },
            { duration: OPEN_MS, easing: CURVE, direction, fill: 'forwards' },
        ).finished;
    };

    const open = async () => {
        if (isMoving.current) return;

        isMoving.current = true;
        const from = box.current!.getBoundingClientRect();
        playback.setFullScreen(handle.current);
        flushSync(() => {
            setFullScreenIndex(index);
            setView('moving');
        });

        const element = video.current!;
        stage.current!.showPopover();
        Object.assign(element.style, {
            inset: `${from.y}px auto auto ${from.x}px`,
            width: `${from.width}px`,
            height: `${from.height}px`,
        });

        const { offsetX, offsetY, width } = await window.desktop.setFullScreen(true);
        await waitForWidth(width);

        element.removeAttribute('style');
        element.volume = START_VOLUME;
        element.muted = false;
        source.current = new DOMRect(from.x + offsetX, from.y + offsetY, from.width, from.height);
        await moveVideo(source.current, 'normal');
        setView('full');
        isMoving.current = false;
    };

    const close = async () => {
        if (isMoving.current) return;

        isMoving.current = true;
        const element = video.current!;
        element.muted = true;
        setView('moving');
        await moveVideo(source.current!, 'reverse');

        const { width } = await window.desktop.setFullScreen(false);
        await waitForWidth(width);

        for (const animation of element.getAnimations()) animation.cancel();
        stage.current!.hidePopover();
        element.play().catch(() => null);
        setView('list');
        setFullScreenIndex(null);
        // the list reports its new size in the next frame, which is no move of the user
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
        playback.setFullScreen(null);
        isMoving.current = false;
    };

    return (
        <div
            ref={box}
            className="media"
            style={mediaSizeOf(message.video)}
            onClick={() => view === 'list' && open()}
        >
            <div
                ref={stage}
                className={view === 'list' ? 'stage' : 'stage stage--full'}
                popover={view === 'list' ? undefined : 'manual'}
            >
                {hasStarted && (
                    <video ref={video} src={mediaUrl(file)} muted loop playsInline preload="auto" />
                )}
                {!hasFrame && <RemoteImage className="media__image" file={poster} />}
                {view === 'full' && <VideoControls video={video.current!} onClose={close} />}
            </div>
            <span className="pill pill--left small">
                {formatDuration(seconds)}
                <VolumeX size={14} />
            </span>
            <time className="pill pill--right small">{formatTime(message.time)}</time>
        </div>
    );
};
