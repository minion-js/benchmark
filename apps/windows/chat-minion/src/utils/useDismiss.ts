import { useKeyboardShortcut } from 'minion-js/keyboard';

export const useDismiss = (handler: () => void, enabled = true) =>
    useKeyboardShortcut('Escape', handler, { enabled });
