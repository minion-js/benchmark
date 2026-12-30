import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';

import { getName } from '../utils/data';
import { useTheme } from '../utils/theme';
import { AppText } from './AppText';

const DOT_DELAYS = [0, 150, 300];
const HALF_LOOP = { duration: 600, easing: Easing.bezier(0.42, 0, 0.58, 1) };

const Dot = ({ delay }: { delay: number }) => {
    const { colors } = useTheme();
    const offset = useSharedValue(0);
    const style = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));

    useEffect(() => {
        offset.value = withDelay(delay, withRepeat(withTiming(-4, HALF_LOOP), -1, true));
    }, [offset, delay]);

    return (
        <Animated.View
            style={[{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.muted }, style]}
        />
    );
};

export const TypingRow = ({ author }: { author: number }) => {
    const { colors } = useTheme();

    return (
        <View
            style={{
                height: 24,
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 16,
                gap: 6,
                backgroundColor: colors.canvas,
            }}
        >
            <AppText variant='small' style={{ color: colors.muted }}>
                {`${getName(author)} is typing`}
            </AppText>
            <View style={{ flexDirection: 'row', gap: 3 }}>
                {DOT_DELAYS.map((delay) => (
                    <Dot key={delay} delay={delay} />
                ))}
            </View>
        </View>
    );
};
