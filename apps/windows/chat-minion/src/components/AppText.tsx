import { Text, type TextProps } from 'minion-js';

import { useTheme } from '../utils/theme.ts';

export const TEXT_STYLES = {
    title: { fontSize: 16, lineHeight: 22, fontWeight: 600 },
    name: { fontSize: 14, lineHeight: 20, fontWeight: 600 },
    body: { fontSize: 14, lineHeight: 20, fontWeight: 400 },
    author: { fontSize: 13, lineHeight: 18, fontWeight: 600 },
    small: { fontSize: 11, lineHeight: 14, fontWeight: 400 },
    emoji: { fontSize: 40, lineHeight: 48, fontWeight: 400 },
} as const;

type AppTextProps = TextProps & { variant?: keyof typeof TEXT_STYLES };

export const AppText = ({ variant = 'body', style, ...props }: AppTextProps) => {
    const { colors } = useTheme();

    return (
        <Text
            allowFontScaling={false}
            {...props}
            style={[{ fontFamily: 'Segoe UI', color: colors.text }, TEXT_STYLES[variant], style]}
        />
    );
};
