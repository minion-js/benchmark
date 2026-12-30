import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { TEXT_STYLES } from '../utils/metrics';
import { useTheme } from '../utils/theme';
import { IconButton } from './IconButton';

const PADDING_Y = 10;
const MAX_LINES = 5;
const TEXT_STYLE = TEXT_STYLES.body;

export const Composer = ({ onSend }: { onSend: (text: string) => void }) => {
    const { colors } = useTheme();
    const [text, setText] = useState('');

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
                paddingLeft: 12,
                paddingRight: 8,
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
                onChangeText={setText}
                style={{
                    ...TEXT_STYLE,
                    flex: 1,
                    minHeight: TEXT_STYLE.lineHeight + 2 * PADDING_Y,
                    maxHeight: MAX_LINES * TEXT_STYLE.lineHeight + 2 * PADDING_Y,
                    paddingHorizontal: 16,
                    paddingVertical: PADDING_Y,
                    borderRadius: 20,
                    color: colors.text,
                    backgroundColor: colors.canvas,
                }}
            />
            <IconButton icon='send' label='Send' onPress={handleSend} />
        </View>
    );
};
