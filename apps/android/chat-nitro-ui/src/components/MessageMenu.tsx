import { View, type ViewRef } from 'nitro-ui-renderer';
import { useEffect, useRef, useState } from 'react';

import type { Message } from '../utils/data.ts';
import { linear, standard } from '../utils/easing.ts';
import { FILL } from '../utils/metrics.ts';
import { runMotion } from '../utils/motion.ts';
import { platform } from '../utils/platform.ts';
import { useTheme } from '../utils/theme.ts';
import { useDismiss } from '../utils/useDismiss.ts';
import { useWindowSize } from '../utils/useWindowSize.ts';
import { AppText } from './AppText.tsx';
import { Touchable } from './Touchable.tsx';

const LABELS = ['Reply', 'Copy', 'Forward', 'Delete'];
const WIDTH = 200;
const ITEM_HEIGHT = 40;
const HEIGHT = LABELS.length * ITEM_HEIGHT + 10;
const ENTER_DURATION = 150;
const EXIT_DURATION = 100;
const SHADOW = [{ offsetX: 0, offsetY: 8, blurRadius: 24, color: '#00000033' }];

type MessageMenuProps = { message: Message; x: number; y: number; onClosed: () => void };

export const MessageMenu = ({ message, x, y, onClosed }: MessageMenuProps) => {
    const { colors } = useTheme();
    const window = useWindowSize();
    const [isOpen, setIsOpen] = useState(true);
    const menu = useRef<ViewRef>(null);
    const left = x + WIDTH <= window.width ? x : Math.max(0, x - WIDTH);
    const top = Math.max(0, Math.min(y, window.height - HEIGHT));

    useEffect(
        () =>
            runMotion({
                duration: isOpen ? ENTER_DURATION : EXIT_DURATION,
                easing: isOpen ? standard : linear,
                onFrame: (progress) => {
                    const view = menu.current!;
                    const scale = isOpen ? 0.9 + 0.1 * progress : 1;

                    view.opacity = isOpen ? progress : 1 - progress;
                    view.setScale(scale, scale, 1);
                },
                onEnd: isOpen ? undefined : onClosed,
            }),
        [isOpen],
    );

    const close = () => setIsOpen(false);

    const handleSelect = (label: string) => {
        if (label === 'Copy' && 'text' in message) platform.copyText(message.text);

        close();
    };

    useDismiss(close);

    return (
        <Touchable onPress={close} layout={FILL}>
            <View
                ref={menu}
                layout={{
                    position: 'absolute',
                    left,
                    top,
                    width: WIDTH,
                    padding: 4,
                    borderWidth: 1,
                }}
                style={{
                    opacity: 0,
                    cornerRadius: 8,
                    borderColor: colors.line,
                    background: colors.background,
                    boxShadow: SHADOW,
                }}
            >
                {LABELS.map((label) => (
                    <Touchable
                        key={label}
                        pressedColor={colors.hover}
                        onPress={() => handleSelect(label)}
                        layout={{
                            height: ITEM_HEIGHT,
                            paddingHorizontal: 12,
                            justifyContent: 'center',
                        }}
                    >
                        <AppText text={label} />
                    </Touchable>
                ))}
            </View>
        </Touchable>
    );
};
