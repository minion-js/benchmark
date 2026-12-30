import { type ReactNode, useEffect, useEffectEvent } from 'react';
import { View } from 'react-native';
import Animated, {
    interpolate,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { useSafeAreaFrame } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { fit } from '../utils/fit';
import { FILL, type Rect } from '../utils/layout';
import { EASING, EXPAND_DURATION } from '../utils/motion';

type ExpandingMediaProps = {
    origin: Rect;
    media: { width: number; height: number };
    isOpen: boolean;
    onClosed: () => void;
    controls?: ReactNode;
    children: ReactNode;
};

export const ExpandingMedia = ({
    origin,
    media,
    isOpen,
    onClosed,
    controls,
    children,
}: ExpandingMediaProps) => {
    const window = useSafeAreaFrame();
    const progress = useSharedValue(0);
    const { width } = fit(media, window);
    const handleClosed = useEffectEvent(onClosed);

    useEffect(() => {
        const finish = () => handleClosed();

        progress.value = withTiming(
            isOpen ? 1 : 0,
            { duration: EXPAND_DURATION, easing: EASING },
            (isFinished) => {
                if (isFinished && !isOpen) scheduleOnRN(finish);
            },
        );
    }, [isOpen, progress]);

    const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
    const contentStyle = useAnimatedStyle(() => {
        const between = (start: number, end: number) =>
            interpolate(progress.value, [0, 1], [start, end]);

        return {
            transform: [
                { translateX: between(origin.x + origin.width / 2 - window.width / 2, 0) },
                { translateY: between(origin.y + origin.height / 2 - window.height / 2, 0) },
                { scale: between(origin.width / width, 1) },
            ],
        };
    });

    return (
        <View style={FILL}>
            <Animated.View style={[FILL, { backgroundColor: '#000000' }, backdropStyle]} />
            <Animated.View style={[FILL, contentStyle]}>{children}</Animated.View>
            {controls}
        </View>
    );
};
