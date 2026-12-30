import {
    computeAnchoredPosition,
    ContextMenu,
    MenuItem,
    type PopoverMotion,
    View,
} from 'minion-js';
import * as Clipboard from 'minion-js/clipboard';
import { animatedStyle, expression } from 'minion-js/motion';
import { type ReactNode, useState } from 'react';

import type { Message } from '../utils/data.ts';
import { EASING } from '../utils/motion.ts';
import { useTheme } from '../utils/theme.ts';
import { AppText } from './AppText.tsx';

const LABELS = ['Reply', 'Copy', 'Forward', 'Delete'];

const MOTION: PopoverMotion = {
    enterDuration: 150,
    exitDuration: 100,
    viewportPadding: 0,
    position: (anchor, size, viewport) =>
        computeAnchoredPosition({
            anchor,
            size,
            viewport,
            placement: 'right-start',
            offset: 0,
            padding: 0,
        }),
};
const ENTER_MOTION = { ...MOTION, easing: EASING };
const EXIT_MOTION = { ...MOTION, easing: 'linear' } as const;

export const MessageMenu = ({ message, children }: { message: Message; children: ReactNode }) => {
    const { colors } = useTheme();
    const [isOpen, setIsOpen] = useState(false);

    const handleSelect = (label: string) => {
        if (label === 'Copy' && 'text' in message) void Clipboard.setStringAsync(message.text);
    };

    return (
        <ContextMenu
            onOpenChange={setIsOpen}
            menuMotion={isOpen ? ENTER_MOTION : EXIT_MOTION}
            menuStyle={{ backgroundColor: 'transparent', borderWidth: 0, overflow: 'visible' }}
            menu={({ progress, open }) => (
                <View
                    style={[
                        {
                            width: 200,
                            padding: 4,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: colors.line,
                            backgroundColor: colors.background,
                            boxShadow: {
                                offsetX: 0,
                                offsetY: 8,
                                blurRadius: 24,
                                color: '#00000033',
                            },
                        },
                        animatedStyle({
                            opacity: progress,
                            scale: open ? expression.interpolate(progress, [0, 1], [0.9, 1]) : 1,
                        }),
                    ]}
                >
                    {LABELS.map((label) => (
                        <MenuItem
                            key={label}
                            textValue={label}
                            onPress={() => handleSelect(label)}
                            style={({ hovered, pressed, highlighted }) => ({
                                height: 40,
                                minHeight: 40,
                                paddingHorizontal: 12,
                                paddingVertical: 0,
                                justifyContent: 'center',
                                borderRadius: 4,
                                backgroundColor:
                                    hovered || pressed || highlighted
                                        ? colors.hover
                                        : 'transparent',
                            })}
                        >
                            <AppText>{label}</AppText>
                        </MenuItem>
                    ))}
                </View>
            )}
        >
            {children}
        </ContextMenu>
    );
};
