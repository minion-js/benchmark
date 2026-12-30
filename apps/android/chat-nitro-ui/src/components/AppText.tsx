import { Text, type TextProps } from 'nitro-ui-renderer';

import { TEXT_STYLES } from '../utils/metrics.ts';
import { useTheme } from '../utils/theme.ts';

type AppTextProps = Pick<TextProps, 'text' | 'layout' | 'style' | 'numberOfLines' | 'color'> & {
    variant?: keyof typeof TEXT_STYLES;
};

export const AppText = ({ variant = 'body', color, ...props }: AppTextProps) => {
    const { colors } = useTheme();

    return <Text {...TEXT_STYLES[variant]} color={color ?? colors.text} {...props} />;
};
