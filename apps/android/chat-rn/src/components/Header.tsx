import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../utils/theme';

export const Header = ({ children }: { children: ReactNode }) => {
    const { colors } = useTheme();
    const { top } = useSafeAreaInsets();

    return (
        <View
            style={{
                height: 56 + top,
                paddingTop: top,
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 12,
                paddingRight: 8,
                gap: 12,
                backgroundColor: colors.background,
                borderBottomWidth: 1,
                borderColor: colors.line,
            }}
        >
            {children}
        </View>
    );
};
