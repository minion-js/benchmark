import { useSyncExternalStore } from 'react';

import type { VoiceMessage } from '../types';
import { mediaUrl } from './data';

export type Playback = {
    id: number;
    audio: HTMLAudioElement;
    isPaused: boolean;
    isRunning: boolean;
};

const listeners = new Set<() => void>();
let playback: Playback | null = null;

const update = (next: Playback | null) => {
    playback = next;
    for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);

    return () => listeners.delete(listener);
};

export const stopVoice = () => {
    playback?.audio.pause();
    playback?.audio.removeAttribute('src');
    update(null);
};

export const toggleVoice = ({ id, voice }: VoiceMessage) => {
    if (playback?.id === id) {
        const { audio, isPaused } = playback;

        if (isPaused) audio.play().catch(() => null);
        else audio.pause();

        return update({ ...playback, isPaused: !isPaused, isRunning: false });
    }

    stopVoice();

    const audio = new Audio(mediaUrl(voice.file));
    const setRunning = (isRunning: boolean) => {
        if (playback?.audio === audio) update({ ...playback, isRunning });
    };
    audio.onplaying = () => setRunning(true);
    audio.onwaiting = () => setRunning(false);
    audio.onended = stopVoice;
    audio.play().catch(() => null);
    update({ id, audio, isPaused: false, isRunning: false });
};

export const useVoicePlayback = (id: number) =>
    useSyncExternalStore(subscribe, () => (playback?.id === id ? playback : null));
