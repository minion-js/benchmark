import { View } from 'minion-js';
import type { ReactNode } from 'react';

import { useTheme } from '../utils/theme.ts';

export const Header = ({ children }: { children: ReactNode }) => {
    const { colors } = useTheme();

    return (
        <View
            style={{
                height: 56,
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
