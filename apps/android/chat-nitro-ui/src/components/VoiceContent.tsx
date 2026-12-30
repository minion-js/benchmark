import type { MediaPlayer } from 'app-chatkit';
import { Image, View, type ViewRef } from 'nitro-ui-renderer';
import { useEffect, useRef } from 'react';

import pause from '../assets/pause.svg';
import play from '../assets/play.svg';
import { useConversation } from '../utils/conversation.ts';
import type { VoiceMessage } from '../utils/data.ts';
import { FILL } from '../utils/metrics.ts';
import { loopFrames } from '../utils/motion.ts';
import { useTheme } from '../utils/theme.ts';
import { Touchable } from './Touchable.tsx';

const WAVE_WIDTH = 190;
const WAVE_HEIGHT = 40;
const BAR_WIDTH = 2;

const Wave = ({ levels, color }: { levels: number[]; color: string }) => (
    <View
        layout={{
            width: WAVE_WIDTH,
            height: WAVE_HEIGHT,
            flexDirection: 'row',
            alignItems: 'center',
            gap: BAR_WIDTH,
        }}
    >
        {levels.map((level, index) => (
            <View
                key={index}
                layout={{ width: BAR_WIDTH, height: level }}
                style={{ background: color }}
            />
        ))}
    </View>
);

type PlayedWaveProps = { player: MediaPlayer; seconds: number; levels: number[] };

const PlayedWave = ({ player, seconds, levels }: PlayedWaveProps) => {
    const { colors } = useTheme();
    const window = useRef<ViewRef>(null);
    const content = useRef<ViewRef>(null);

    // the window moves in from the left while its content stands still
    useEffect(
        () =>
            loopFrames(() => {
                const hidden = WAVE_WIDTH * (1 - Math.min(1, player.position / seconds));

                window.current?.setTranslation(-hidden, 0, 0);
                content.current?.setTranslation(hidden, 0, 0);
            }),
        [player, seconds],
    );

    return (
        <View
            ref={window}
            layout={{ ...FILL, overflow: 'hidden' }}
            style={{ translateX: -WAVE_WIDTH }}
        >
            <View ref={content} style={{ translateX: WAVE_WIDTH }}>
                <Wave levels={levels} color={colors.accent} />
            </View>
        </View>
    );
};

export const VoiceContent = ({ message }: { message: VoiceMessage }) => {
    const { colors } = useTheme();
    const { voiceId, voicePlayer, isVoicePlaying, onVoiceToggle } = useConversation();
    const { wave, seconds } = message.voice;
    const isCurrent = voiceId === message.id;

    return (
        <View layout={{ width: 260, height: 40, flexDirection: 'row', gap: 12 }}>
            <Touchable
                onPress={() => onVoiceToggle(message)}
                layout={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
                style={{ cornerRadius: 20, background: colors.accent }}
            >
                <Image
                    image={isCurrent && isVoicePlaying ? pause : play}
                    layout={{ width: 20, height: 20 }}
                    style={{ tintColor: colors.onAccent }}
                />
            </Touchable>
            <View layout={{ width: WAVE_WIDTH, height: WAVE_HEIGHT, overflow: 'hidden' }}>
                <Wave levels={wave} color={colors.muted} />
                {isCurrent && voicePlayer && (
                    <PlayedWave player={voicePlayer} seconds={seconds} levels={wave} />
                )}
            </View>
        </View>
    );
};
