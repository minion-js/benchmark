import { useKeyboardShortcut } from 'minion-js';

export const useDismiss = (handler: () => void, enabled = true) =>
    useKeyboardShortcut('Escape', handler, { enabled });
