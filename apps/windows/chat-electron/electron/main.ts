import path from 'node:path';

import { app, BrowserWindow, ipcMain, Menu, nativeTheme } from 'electron';

import type { Theme, WindowChange } from '../src/types';

const SIZE = { width: 1200, height: 800 };
const MINIMUM_SIZE = { width: 720, height: 480 };
// the driver puts the window on a chosen monitor without taking the focus
const { BENCH_X, BENCH_Y, BENCH_SILENT } = process.env;

if (BENCH_SILENT) app.commandLine.appendSwitch('mute-audio');

const createWindow = () => {
    const window = new BrowserWindow({
        ...SIZE,
        ...(BENCH_X && { x: Number(BENCH_X), y: Number(BENCH_Y ?? 0) }),
        useContentSize: true,
        show: false,
        backgroundColor: '#ffffff',
        webPreferences: { preload: path.join(import.meta.dirname, 'preload.cjs') },
    });
    const [width, height] = window.getSize();
    const [contentWidth, contentHeight] = window.getContentSize();

    window.setMinimumSize(
        MINIMUM_SIZE.width + width - contentWidth,
        MINIMUM_SIZE.height + height - contentHeight,
    );
    window.once('ready-to-show', () => (BENCH_X ? window.showInactive() : window.show()));
    window.loadFile(path.join(import.meta.dirname, '../renderer/index.html'));
};

nativeTheme.themeSource = 'light';
Menu.setApplicationMenu(null);

ipcMain.on('theme', (_event, theme: Theme) => {
    nativeTheme.themeSource = theme;
});

ipcMain.handle('full-screen', async (event, isFullScreen: boolean): Promise<WindowChange> => {
    const window = BrowserWindow.fromWebContents(event.sender)!;
    const before = window.getContentBounds();

    if (window.isFullScreen() !== isFullScreen) {
        await new Promise<void>((resolve) => {
            if (isFullScreen) window.once('enter-full-screen', () => resolve());
            else window.once('leave-full-screen', () => resolve());

            window.setFullScreen(isFullScreen);
        });
    }

    const after = window.getContentBounds();

    return { offsetX: before.x - after.x, offsetY: before.y - after.y, width: after.width };
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
