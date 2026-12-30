import { View } from 'nitro-ui-renderer';
import type { ReactNode } from 'react';

import { useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';

export const Header = ({ children }: { children: ReactNode }) => {
    const { colors } = useTheme();
    const { top } = useBarInsets();

    return (
        <View
            layout={{
                height: 56 + top,
                paddingTop: top,
                paddingBottom: 1,
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 12,
                paddingRight: 8,
                gap: 12,
            }}
            style={{ background: colors.background }}
        >
            {children}
            <View
                layout={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1 }}
                style={{ background: colors.line }}
            />
        </View>
    );
};
