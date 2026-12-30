import { createContext, useContext } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';

const light = {
    background: '#FFFFFF',
    canvas: '#EEF1F4',
    text: '#16181B',
    muted: '#69717A',
    line: '#DDE1E6',
    hover: '#F1F3F6',
    selected: '#DCE9FF',
    accent: '#1F6FEB',
    onAccent: '#FFFFFF',
    incoming: '#FFFFFF',
    outgoing: '#CFE3FF',
    inset: '#16181B0F',
    placeholder: '#D5DAE0',
    match: '#FFE066',
};

const dark: typeof light = {
    background: '#15171A',
    canvas: '#0D0F11',
    text: '#F1F3F5',
    muted: '#98A1AB',
    line: '#292D32',
    hover: '#1E2125',
    selected: '#1D3357',
    accent: '#4C8DFF',
    onAccent: '#FFFFFF',
    incoming: '#22262B',
    outgoing: '#1C4480',
    inset: '#FFFFFF14',
    placeholder: '#2C3137',
    match: '#7A5F00',
};

export const themes = { light, dark };

type Theme = {
    colors: typeof light;
    isDark: boolean;
    mode: ThemeMode;
    setMode: (mode: ThemeMode) => void;
};

export const ThemeContext = createContext<Theme>({
    colors: light,
    isDark: false,
    mode: 'light',
    setMode: () => {},
});

export const useTheme = () => useContext(ThemeContext);
