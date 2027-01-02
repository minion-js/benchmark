import { TextInput, View } from 'minion-js';
import { measure } from 'minion-js/measure';
import { useState } from 'react';

import { ENTER_SENDS, TEXT_STYLES } from '../utils/metrics.ts';
import { useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';
import { IconButton } from './IconButton.tsx';

const PADDING_X = 16;
const PADDING_Y = 10;
const MAX_LINES = 5;
const TEXT_STYLE = TEXT_STYLES.body;

export const Composer = ({ onSend }: { onSend: (text: string) => void }) => {
    const { colors } = useTheme();
    const { left, right } = useBarInsets();
    const [text, setText] = useState('');
    const [width, setWidth] = useState(0);
    // the space gives an empty last line its height
    const { lineCount } = measure.text(`${text} `, TEXT_STYLE, {
        maxWidth: Math.max(1, width - 2 * PADDING_X),
        allowFontScaling: false,
    });
    const lines = Math.min(MAX_LINES, lineCount);

    const handleSend = () => {
        const message = text.trim();

        if (!message) return;

        setText('');
        onSend(message);
    };

    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'flex-end',
                paddingLeft: 12 + left,
                paddingRight: 8 + right,
                paddingVertical: 8,
                backgroundColor: colors.background,
            }}
        >
            <TextInput
                multiline
                value={text}
                placeholder='Write a message'
                placeholderTextColor={colors.muted}
                cursorColor={colors.accent}
                allowFontScaling={false}
                onValueChange={setText}
                onLayout={({ layout }) => setWidth(layout.width)}
                onKeyDown={(event) => {
                    if (!ENTER_SENDS || event.key !== 'Enter' || event.shiftKey) return;

                    event.preventDefault();
                    handleSend();
                }}
                style={{
                    ...TEXT_STYLE,
                    flex: 1,
                    height: lines * TEXT_STYLE.lineHeight + 2 * PADDING_Y,
                    paddingHorizontal: PADDING_X,
                    paddingVertical: PADDING_Y,
                    borderRadius: 20,
                    color: colors.text,
                    backgroundColor: colors.canvas,
                }}
            />
            {/* the keyboard stays open */}
            <View focusOnPress='keep'>
                <IconButton icon='mdi:send-outline' label='Send' onPress={handleSend} />
            </View>
        </View>
    );
};
