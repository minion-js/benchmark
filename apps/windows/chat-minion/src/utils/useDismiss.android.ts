import { useMinionApp } from 'minion-js';

export const useDismiss = (handler: () => void, enabled = true) =>
    useMinionApp().onBack(handler, { enabled });
