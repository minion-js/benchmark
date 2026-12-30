import { useBackHandler } from 'minion-js/back-handler';

export const useDismiss = (handler: () => void, enabled = true) => useBackHandler(enabled, handler);
