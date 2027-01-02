import { View } from 'minion-js';
import {
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withTiming,
} from 'minion-js/motion';
import { useEffect } from 'react';

import { getName } from '../utils/data.ts';
import { useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';
import { AppText } from './AppText.tsx';

const DOT_DELAYS = [0, 150, 300];
const HALF_LOOP = { duration: 600, easing: [0.42, 0, 0.58, 1] as const };

const Dot = ({ delay }: { delay: number }) => {
    const { colors } = useTheme();
    const offset = useSharedValue(0);
    const style = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));

    useEffect(() => {
        offset.value = withDelay(
            delay,
            withRepeat(withTiming(-4, HALF_LOOP), { count: Infinity, reverse: true }),
        );
    }, [offset, delay]);

    return (
        <View
            style={[{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.muted }, style]}
        />
    );
};

export const TypingRow = ({ author }: { author: number }) => {
    const { colors } = useTheme();
    const { left, right } = useBarInsets();

    return (
        <View
            style={{
                height: 24,
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 16 + left,
                paddingRight: 16 + right,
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
