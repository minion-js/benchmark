import { View, type ViewRef } from 'nitro-ui-renderer';
import { useEffect, useRef } from 'react';

import { getName } from '../utils/data.ts';
import { cubicBezier } from '../utils/easing.ts';
import { loopFrames } from '../utils/motion.ts';
import { useTheme } from '../utils/theme.ts';
import { AppText } from './AppText.tsx';

const DOT_DELAYS = [0, 150, 300];
const HALF_LOOP = 600;
const DOT_RISE = 4;
const easeInOut = cubicBezier([0.42, 0, 0.58, 1]);

const Dot = ({ delay }: { delay: number }) => {
    const { colors } = useTheme();
    const dot = useRef<ViewRef>(null);

    useEffect(
        () =>
            loopFrames((elapsed) => {
                const turns = Math.max(0, elapsed - delay) / HALF_LOOP;
                const progress = turns % 2 < 1 ? turns % 2 : 2 - (turns % 2);

                dot.current?.setTranslation(0, -DOT_RISE * easeInOut(progress), 0);
            }),
        [delay],
    );

    return (
        <View
            ref={dot}
            layout={{ width: 4, height: 4 }}
            style={{ cornerRadius: 2, background: colors.muted }}
        />
    );
};

export const TypingRow = ({ author }: { author: number }) => {
    const { colors } = useTheme();

    return (
        <View
            layout={{
                height: 24,
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 16,
                gap: 6,
            }}
            style={{ background: colors.canvas }}
        >
            <AppText variant='small' text={`${getName(author)} is typing`} color={colors.muted} />
            <View layout={{ flexDirection: 'row', gap: 3 }}>
                {DOT_DELAYS.map((delay) => (
                    <Dot key={delay} delay={delay} />
                ))}
            </View>
        </View>
    );
};
