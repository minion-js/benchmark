import { type TextInputRef, View } from 'nitro-ui-renderer';
import { memo, useRef } from 'react';

import sendOutline from '../assets/send-outline.svg';
import { TEXT_STYLES } from '../utils/metrics.ts';
import { platform } from '../utils/platform.ts';
import { useTheme } from '../utils/theme.ts';
import { AppInput } from './AppInput.tsx';
import { IconButton } from './IconButton.tsx';

const PADDING_Y = 10;
const MAX_LINES = 5;
const { lineHeight } = TEXT_STYLES.body;

export const Composer = memo(({ onSend }: { onSend: (text: string) => void }) => {
    const { colors } = useTheme();
    const input = useRef<TextInputRef>(null);

    const handleSend = () => {
        const message = input.current!.text.trim();

        if (!message) return;

        platform.clearInput(input.current!);
        onSend(message);
    };

    return (
        <View
            layout={{
                flexDirection: 'row',
                alignItems: 'flex-end',
                paddingLeft: 12,
                paddingRight: 8,
                paddingVertical: 8,
            }}
            style={{ background: colors.background }}
        >
            <AppInput
                ref={input}
                multiline
                placeholder='Write a message'
                layout={{
                    flex: 1,
                    height: undefined,
                    minHeight: lineHeight + 2 * PADDING_Y,
                    maxHeight: MAX_LINES * lineHeight + 2 * PADDING_Y,
                    paddingHorizontal: 16,
                    paddingVertical: PADDING_Y,
                }}
                style={{ cornerRadius: 20, background: colors.canvas }}
            />
            <IconButton icon={sendOutline} onPress={handleSend} />
        </View>
    );
});
