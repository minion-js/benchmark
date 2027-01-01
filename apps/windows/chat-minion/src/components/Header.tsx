import { View } from 'minion-js';
import type { ReactNode } from 'react';

import { useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';

export const Header = ({ children }: { children: ReactNode }) => {
    const { colors } = useTheme();
    const { top, left, right } = useBarInsets();

    return (
        <View
            style={{
                height: 56 + top,
                paddingTop: top,
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 12 + left,
                paddingRight: 8 + right,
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
