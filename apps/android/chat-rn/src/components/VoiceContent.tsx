import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { VoiceMessage } from '../utils/data';
import { FILL } from '../utils/layout';
import { useTheme } from '../utils/theme';
import type { VoicePlayer } from '../utils/useVoicePlayer';
import { Icon } from './Icon';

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

type PlayedWaveProps = { levels: number[]; progress: VoicePlayer['progress'] };

const PlayedWave = ({ levels, progress }: PlayedWaveProps) => {
    const { colors } = useTheme();
    // the window moves in from the left while its content stands still
    const windowStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: (progress.value - 1) * WAVE_WIDTH }],
    }));
    const contentStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: (1 - progress.value) * WAVE_WIDTH }],
    }));

    return (
        <Animated.View style={[FILL, { overflow: 'hidden' }, windowStyle]}>
            <Animated.View style={contentStyle}>
                <Wave levels={levels} color={colors.accent} />
            </Animated.View>
        </Animated.View>
    );
};

export const VoiceContent = ({ message, voice }: { message: VoiceMessage; voice: VoicePlayer }) => {
    const { colors } = useTheme();
    const isCurrent = voice.message?.id === message.id;
    const isPlaying = isCurrent && voice.isPlaying;
    const { wave } = message.voice;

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
                <Icon name={isPlaying ? 'pause' : 'play'} color={colors.onAccent} />
            </Pressable>
            <View style={{ width: WAVE_WIDTH, height: WAVE_HEIGHT, overflow: 'hidden' }}>
                <Wave levels={wave} color={colors.muted} />
                {isCurrent && <PlayedWave levels={wave} progress={voice.progress} />}
            </View>
        </View>
    );
};
