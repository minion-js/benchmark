import { useColorScheme } from 'minion-js';
import { Router } from 'minion-js/react/router';
import { useMemo, useState } from 'react';

import { router } from './router.ts';
import { ThemeContext, type ThemeMode, themes } from './utils/theme.ts';

const App = () => {
    const systemScheme = useColorScheme();
    const [mode, setMode] = useState<ThemeMode>('light');
    const isDark = (mode === 'system' ? systemScheme : mode) === 'dark';
    const theme = useMemo(
        () => ({ colors: themes[isDark ? 'dark' : 'light'], isDark, mode, setMode }),
        [isDark, mode],
    );

    return (
        <ThemeContext.Provider value={theme}>
            <Router router={router} />
        </ThemeContext.Provider>
    );
};

export default App;
