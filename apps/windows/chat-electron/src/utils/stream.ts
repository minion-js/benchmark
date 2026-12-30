import type { Message } from '../types';

const STREAM_URL = 'ws://127.0.0.1:8787/stream';

export type StreamEvent =
    { type: 'message'; message: Message } | { type: 'typing'; author: number | null };

type Listener = (event: StreamEvent) => void;

let listener: Listener | null = null;

export const openStream = () => {
    const socket = new WebSocket(STREAM_URL);
    socket.onmessage = ({ data }) => listener?.(JSON.parse(data));
};

export const listenToStream = (next: Listener) => {
    listener = next;

    return () => {
        listener = null;
    };
};
