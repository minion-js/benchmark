import {
    GestureRecognizerState,
    LongPressGestureRecognizer,
    processColor,
    TapGestureRecognizer,
    View,
    type ViewProps,
    type ViewRef,
} from 'nitro-ui-renderer';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { platform } from '../utils/platform.ts';

const LONG_PRESS_SECONDS = 0.4;

type TouchableProps = Omit<ViewProps, 'gestureRecognizers'> & {
    pressedColor?: string;
    onPress?: (view: ViewRef, recognizer: TapGestureRecognizer) => void;
    onLongPress?: (recognizer: LongPressGestureRecognizer) => void;
};

export const Touchable = ({ pressedColor, onPress, onLongPress, ...props }: TouchableProps) => {
    const view = useRef<ViewRef>(null);
    const handlers = useRef({ onPress, onLongPress });

    useLayoutEffect(() => {
        handlers.current = { onPress, onLongPress };
    });

    const [gestures] = useState(() => {
        const tap = new TapGestureRecognizer();

        tap.onTap = (recognizer, target) =>
            handlers.current.onPress?.(target as ViewRef, recognizer);

        if (!onLongPress) return [tap];

        const longPress = new LongPressGestureRecognizer();

        longPress.minimumPressDuration = LONG_PRESS_SECONDS;
        longPress.onLongPress = (recognizer) => {
            if (recognizer.state === GestureRecognizerState.Began)
                handlers.current.onLongPress?.(recognizer);
        };

        return onPress ? [tap, longPress] : [longPress];
    });

    useEffect(() => {
        if (pressedColor) platform.setPressedColor(view.current!, processColor(pressedColor));
    }, [pressedColor]);

    return <View ref={view} gestureRecognizers={gestures} {...props} />;
};
