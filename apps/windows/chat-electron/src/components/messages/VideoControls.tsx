import { Minimize, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { type PointerEvent, useEffect, useEffectEvent, useRef, useState } from 'react';

import { useEscape } from '../../utils/escape';
import { formatDuration } from '../../utils/time';

const HIDE_MS = 2000;
const SEEK_SECONDS = 10;
const VOLUME_STEP = 0.1;

type SliderProps = { label: string; className: string; onChange: (share: number) => void };

type Props = { video: HTMLVideoElement; onClose: () => void };

const clamp = (value: number, maximum: number) => Math.min(Math.max(value, 0), maximum);

const Slider = ({ label, className, onChange }: SliderProps) => {
    const handlePointer = (event: PointerEvent<HTMLDivElement>) => {
        if (!event.buttons) return;

        const { left, width } = event.currentTarget.getBoundingClientRect();
        event.currentTarget.setPointerCapture(event.pointerId);
        onChange(clamp((event.clientX - left) / width, 1));
    };

    return (
        <div
            role="slider"
            aria-label={label}
            className={`slider ${className}`}
            onPointerDown={handlePointer}
            onPointerMove={handlePointer}
        >
            <div className="slider__bar">
                <div className="slider__value" />
            </div>
        </div>
    );
};

export const VideoControls = ({ video, onClose }: Props) => {
    const bar = useRef<HTMLDivElement>(null);
    const position = useRef<HTMLSpanElement>(null);
    const [isVisible, setIsVisible] = useState(false);
    const [isPaused, setIsPaused] = useState(video.paused);
    const [isMuted, setIsMuted] = useState(video.muted);

    const togglePlay = () => {
        if (video.paused) video.play().catch(() => null);
        else video.pause();
    };
    const toggleMute = () => {
        video.muted = !video.muted;
    };
    const seek = (time: number) => {
        video.currentTime = clamp(time, video.duration);
    };
    const setVolume = (volume: number) => {
        video.volume = clamp(volume, 1);
    };
    const actions: Record<string, () => void> = {
        ' ': togglePlay,
        ArrowRight: () => seek(video.currentTime + SEEK_SECONDS),
        ArrowLeft: () => seek(video.currentTime - SEEK_SECONDS),
        ArrowUp: () => setVolume(video.volume + VOLUME_STEP),
        ArrowDown: () => setVolume(video.volume - VOLUME_STEP),
        m: toggleMute,
    };
    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];

        if (!action) return;

        event.preventDefault();
        action();
    });

    useEscape(onClose);

    useEffect(() => {
        let timer = 0;
        let last: globalThis.PointerEvent | null = null;
        const listeners = new AbortController();
        const options = { signal: listeners.signal, passive: true };
        const show = (event: globalThis.PointerEvent) => {
            // chromium also reports a move when the page changes under a resting pointer
            const isResting =
                event.type === 'pointermove' &&
                (!last || (last.screenX === event.screenX && last.screenY === event.screenY));
            last = event;

            if (isResting) return;

            setIsVisible(true);
            clearTimeout(timer);
            timer = window.setTimeout(() => setIsVisible(false), HIDE_MS);
        };

        addEventListener('pointermove', show, options);
        addEventListener('pointerdown', show, options);
        addEventListener('keydown', handleKey, { signal: listeners.signal });

        for (const type of ['play', 'pause', 'volumechange']) {
            video.addEventListener(
                type,
                () => {
                    setIsPaused(video.paused);
                    setIsMuted(video.muted);
                },
                options,
            );
        }

        return () => {
            clearTimeout(timer);
            listeners.abort();
        };
    }, [video]);

    useEffect(() => {
        if (!isVisible) return;

        let frame = 0;
        const update = () => {
            const { style } = bar.current!;
            style.setProperty('--position', String(video.currentTime / video.duration));
            style.setProperty('--volume', String(video.muted ? 0 : video.volume));
            position.current!.textContent = formatDuration(video.currentTime);
            frame = requestAnimationFrame(update);
        };
        update();

        return () => cancelAnimationFrame(frame);
    }, [isVisible, video]);

    return (
        <div className={isVisible ? 'controls-area' : 'controls-area controls-area--hidden'}>
            {isVisible && (
                <div ref={bar} className="controls">
                    <button
                        type="button"
                        className="icon"
                        aria-label={isPaused ? 'Play' : 'Pause'}
                        onClick={togglePlay}
                    >
                        {isPaused ? <Play size={20} /> : <Pause size={20} />}
                    </button>
                    <span ref={position} />
                    <Slider
                        label="Position"
                        className="slider--position"
                        onChange={(share) => seek(share * video.duration)}
                    />
                    <span>{formatDuration(video.duration)}</span>
                    <button
                        type="button"
                        className="icon"
                        aria-label={isMuted ? 'Unmute' : 'Mute'}
                        onClick={toggleMute}
                    >
                        {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                    </button>
                    <Slider label="Volume" className="slider--volume" onChange={setVolume} />
                    <button
                        type="button"
                        className="icon"
                        aria-label="Exit full screen"
                        onClick={onClose}
                    >
                        <Minimize size={20} />
                    </button>
                </div>
            )}
        </div>
    );
};
