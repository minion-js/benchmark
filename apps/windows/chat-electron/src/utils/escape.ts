import { useEffect, useEffectEvent } from 'react';

const handlers: (() => void)[] = [];

window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') handlers.at(-1)?.();
});

// only the layer that opened last reacts
export const useEscape = (handler: () => void) => {
    const handleEscape = useEffectEvent(handler);

    useEffect(() => {
        const entry = () => handleEscape();
        handlers.push(entry);

        return () => {
            handlers.splice(handlers.indexOf(entry), 1);
        };
    }, []);
};
