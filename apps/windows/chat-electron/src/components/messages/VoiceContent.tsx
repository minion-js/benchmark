import { Pause, Play } from 'lucide-react';
import { memo, useLayoutEffect, useRef } from 'react';

import type { VoiceMessage } from '../../types';
import { toggleVoice, useVoicePlayback } from '../../utils/voicePlayer';

const BAR_WIDTH = 2;
const BAR_STEP = 4;
const HEIGHT = 40;

const Wave = memo(({ wave }: { wave: number[] }) => (
    <svg className="wave__bars" width={wave.length * BAR_STEP} height={HEIGHT}>
        <path
            shapeRendering="crispEdges"
            d={wave
                .map(
                    (level, index) =>
                        `M${index * BAR_STEP} ${(HEIGHT - level) / 2}h${BAR_WIDTH}v${level}h-${BAR_WIDTH}z`,
                )
                .join('')}
        />
    </svg>
));

export const VoiceContent = ({ message }: { message: VoiceMessage }) => {
    const playback = useVoicePlayback(message.id);
    const window = useRef<HTMLDivElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const { wave } = message.voice;

    // two opposite moves cut the played wave at any pixel without a repaint
    useLayoutEffect(() => {
        if (!playback) return;

        const { audio, isRunning } = playback;
        const duration = (audio.duration || message.voice.seconds) * 1000;
        const animations = [
            window.current!.animate({ transform: ['translateX(-100%)', 'none'] }, duration),
            content.current!.animate({ transform: ['translateX(100%)', 'none'] }, duration),
        ];

        for (const animation of animations) {
            animation.currentTime = audio.currentTime * 1000;

            if (!isRunning) animation.pause();
        }

        return () => {
            for (const animation of animations) animation.cancel();
        };
    }, [playback, message]);

    return (
        <div className="voice">
            <button
                type="button"
                className="voice__button"
                aria-label={playback && !playback.isPaused ? 'Pause' : 'Play'}
                onClick={() => toggleVoice(message)}
            >
                {playback && !playback.isPaused ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <div className="wave">
                <Wave wave={wave} />
                <div ref={window} className="wave__played">
                    <div ref={content} className="wave__content">
                        <Wave wave={wave} />
                    </div>
                </div>
            </div>
        </div>
    );
};
