import Clipboard from '@react-native-clipboard/clipboard';
import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { useSafeAreaFrame } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import type { Message } from '../utils/data';
import { FILL } from '../utils/layout';
import { EASING } from '../utils/motion';
import { useTheme } from '../utils/theme';
import { useDismiss } from '../utils/useDismiss';
import { AppText } from './AppText';

const LABELS = ['Reply', 'Copy', 'Forward', 'Delete'];
const WIDTH = 200;
const PADDING = 4;
const ITEM_HEIGHT = 40;
const HEIGHT = LABELS.length * ITEM_HEIGHT + 2 * (PADDING + 1);
const ENTER = { duration: 150, easing: EASING };
const EXIT = { duration: 100, easing: Easing.linear };

export type MenuTarget = { message: Message; x: number; y: number };

type MessageMenuProps = { target: MenuTarget; onClosed: () => void };

export const MessageMenu = ({ target: { message, x, y }, onClosed }: MessageMenuProps) => {
    const { colors } = useTheme();
    const window = useSafeAreaFrame();
    const [isClosing, setIsClosing] = useState(false);
    const scale = useSharedValue(0.9);
    const opacity = useSharedValue(0);
    const style = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ scale: scale.value }],
    }));

    useEffect(() => {
        scale.value = withTiming(1, ENTER);
        opacity.value = withTiming(1, ENTER);
    }, [scale, opacity]);

    const close = () => {
        if (isClosing) return;

        setIsClosing(true);
        opacity.value = withTiming(0, EXIT, () => scheduleOnRN(onClosed));
    };

    const handleSelect = (label: string) => {
        if (label === 'Copy' && 'text' in message) Clipboard.setString(message.text);

        close();
    };

    useDismiss(close);

    return (
        <Pressable accessibilityLabel='Close menu' onPress={close} style={FILL}>
            <Animated.View
                accessibilityRole='menu'
                style={[
                    {
                        position: 'absolute',
                        left: Math.min(x, window.width - WIDTH),
                        top: Math.min(y, window.height - HEIGHT),
                        width: WIDTH,
                        padding: PADDING,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: colors.line,
                        backgroundColor: colors.background,
                        boxShadow: '0px 8px 24px #00000033',
                    },
                    style,
                ]}
            >
                {LABELS.map((label) => (
                    <Pressable
                        key={label}
                        accessibilityRole='menuitem'
                        accessibilityLabel={label}
                        onPress={() => handleSelect(label)}
                        style={({ pressed }) => ({
                            height: ITEM_HEIGHT,
                            paddingHorizontal: 12,
                            justifyContent: 'center',
                            borderRadius: 4,
                            backgroundColor: pressed ? colors.hover : undefined,
                        })}
                    >
                        <AppText>{label}</AppText>
                    </Pressable>
                ))}
            </Animated.View>
        </Pressable>
    );
};
