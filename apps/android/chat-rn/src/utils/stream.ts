import type { Message } from './data';

export type StreamEvent =
    { type: 'message'; message: Message } | { type: 'typing'; author: number | null };

const socket = new WebSocket('ws://127.0.0.1:8787/stream');

export const subscribeStream = (listener: (event: StreamEvent) => void) => {
    const handleMessage = ({ data }: { data?: string }) => listener(JSON.parse(data!));

    socket.addEventListener('message', handleMessage);

    return () => socket.removeEventListener('message', handleMessage);
};
