import { useColorScheme } from 'minion-js';
import { Router } from 'minion-js/react/router';
import { useMemo, useState } from 'react';

import { router } from './router.ts';
import { ThemeContext, type ThemeMode, themes } from './utils/theme.ts';

const App = () => {
    const systemScheme = useColorScheme();
    const [mode, setMode] = useState<ThemeMode>('light');
    const scheme = mode === 'system' ? systemScheme : mode;
    const theme = useMemo(
        () => ({ colors: themes[scheme === 'dark' ? 'dark' : 'light'], mode, setMode }),
        [scheme, mode],
    );

    return (
        <ThemeContext.Provider value={theme}>
            <Router router={router} />
        </ThemeContext.Provider>
    );
};

export default App;
