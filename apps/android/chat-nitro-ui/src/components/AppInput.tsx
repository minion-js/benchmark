import { processColor, TextInput, type TextInputProps, type TextInputRef } from 'nitro-ui-renderer';
import { type RefObject, useLayoutEffect } from 'react';

import { platform } from '../utils/platform.ts';
import { useTheme } from '../utils/theme.ts';

type AppInputProps = Omit<TextInputProps, 'ref'> & { ref: RefObject<TextInputRef | null> };

export const AppInput = ({ ref, ...props }: AppInputProps) => {
    const { colors } = useTheme();

    useLayoutEffect(() => {
        platform.styleInput(
            ref.current!,
            processColor(colors.text),
            processColor(colors.muted),
            processColor(colors.accent),
        );
    }, [ref, colors]);

    return <TextInput ref={ref} {...props} />;
};
