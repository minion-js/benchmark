import { Text, type TextProps } from 'react-native';

import { TEXT_STYLES } from '../utils/metrics';
import { useTheme } from '../utils/theme';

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
