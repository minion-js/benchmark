import { Iconify, Pressable, View } from 'minion-js';
import { animatedStyle, expression } from 'minion-js/motion';
import { Path, Svg } from 'minion-js/svg';

import type { VoiceMessage } from '../utils/data.ts';
import { useTheme } from '../utils/theme.ts';
import type { VoicePlayer } from '../utils/useVoicePlayer.ts';

const WAVE_WIDTH = 190;
const WAVE_HEIGHT = 40;
const BAR_STEP = 4;

const Wave = ({ levels, color }: { levels: number[]; color: string }) => {
    const path = levels
        .map((level, index) => {
            const x = index * BAR_STEP;

            return `M${x} ${(WAVE_HEIGHT - level) / 2}h2v${level}h-2z`;
        })
        .join('');

    return (
        <Svg width={WAVE_WIDTH} height={WAVE_HEIGHT}>
            <Path d={path} fill={color} />
        </Svg>
    );
};

export const VoiceContent = ({ message, voice }: { message: VoiceMessage; voice: VoicePlayer }) => {
    const { colors } = useTheme();
    const isCurrent = voice.messageId === message.id;
    const isPlaying = isCurrent && voice.playing;
    const { wave } = message.voice;
    // the window moves in from the left while its content stands still
    const hidden = expression.mul(expression.sub(1, voice.progress), WAVE_WIDTH);

    return (
        <View style={{ width: 260, height: 40, flexDirection: 'row', gap: 12 }}>
            <Pressable
                accessibilityRole='button'
                accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
                onPress={() => voice.toggle(message)}
                style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.accent,
                }}
            >
                <Iconify
                    icon={isPlaying ? 'mdi:pause' : 'mdi:play'}
                    size={20}
                    color={colors.onAccent}
                />
            </Pressable>
            <View style={{ width: WAVE_WIDTH, height: WAVE_HEIGHT, overflow: 'hidden' }}>
                <Wave levels={wave} color={colors.muted} />
                {isCurrent && (
                    <View
                        style={[
                            {
                                position: 'absolute',
                                left: 0,
                                top: 0,
                                width: WAVE_WIDTH,
                                height: WAVE_HEIGHT,
                                overflow: 'hidden',
                            },
                            animatedStyle({ translateX: expression.sub(0, hidden) }),
                        ]}
                    >
                        <View style={animatedStyle({ translateX: hidden })}>
                            <Wave levels={wave} color={colors.accent} />
                        </View>
                    </View>
                )}
            </View>
        </View>
    );
};
