import { WebSocket } from 'nitro-networking';

import type { Message } from './data.ts';

export type StreamEvent =
    { type: 'message'; message: Message } | { type: 'typing'; author: number | null };

type Listener = (event: StreamEvent) => void;

const listeners = new Set<Listener>();
const socket = new WebSocket('ws://127.0.0.1:8787/stream');

// without a listener the socket keeps 64 messages and then closes
socket.addOnMessageReceivedListener((data) => {
    const event: StreamEvent = JSON.parse(data as string);

    listeners.forEach((listener) => listener(event));
});

export const subscribeStream = (listener: Listener) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};
