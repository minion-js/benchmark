import { NavigationBar, StatusBar } from 'minion-js';
import type { ReactNode } from 'react';

import { useTheme } from '../../../../windows/chat-minion/src/utils/theme.ts';

const Layout = ({ children }: { children?: ReactNode }) => {
    const { isDark } = useTheme();
    const barStyle = isDark ? 'light' : 'dark';

    return (
        <>
            <StatusBar style={barStyle} />
            <NavigationBar style={barStyle} />
            {children}
        </>
    );
};

export default Layout;
