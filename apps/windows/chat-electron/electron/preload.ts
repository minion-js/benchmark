import { contextBridge, ipcRenderer } from 'electron';

import type { Theme, WindowChange } from '../src/types';

const bridge = {
    setTheme: (theme: Theme) => ipcRenderer.send('theme', theme),
    setFullScreen: (isFullScreen: boolean): Promise<WindowChange> =>
        ipcRenderer.invoke('full-screen', isFullScreen),
};

export type Bridge = typeof bridge;

contextBridge.exposeInMainWorld('desktop', bridge);
