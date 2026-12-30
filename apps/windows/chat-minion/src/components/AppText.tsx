import { Text, type TextProps } from 'minion-js';

import { TEXT_STYLES } from '../utils/metrics.ts';
import { useTheme } from '../utils/theme.ts';

type AppTextProps = TextProps & { variant?: keyof typeof TEXT_STYLES };

export const AppText = ({ variant = 'body', style, ...props }: AppTextProps) => {
    const { colors } = useTheme();

    return (
        <Text
            allowFontScaling={false}
            {...props}
            style={[{ color: colors.text }, TEXT_STYLES[variant], style]}
        />
    );
};
