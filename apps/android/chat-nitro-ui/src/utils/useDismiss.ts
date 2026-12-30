import { useEffect, useRef, useSyncExternalStore } from 'react';

type Handler = () => void;

let handlers: Handler[] = [];
const listeners = new Set<Handler>();

const setHandlers = (next: Handler[]) => {
    handlers = next;
    listeners.forEach((listener) => listener());
};

const subscribe = (listener: Handler) => {
    listeners.add(listener);

    return () => listeners.delete(listener);
};

export const useBackHandler = () => useSyncExternalStore(subscribe, () => handlers.at(-1));

// back calls the newest handler
export const useDismiss = (handler: Handler, enabled = true) => {
    const current = useRef(handler);

    useEffect(() => {
        current.current = handler;
    });

    useEffect(() => {
        if (!enabled) return;

        const handle = () => current.current();

        setHandlers([...handlers, handle]);

        return () => setHandlers(handlers.filter((other) => other !== handle));
    }, [enabled]);
};
