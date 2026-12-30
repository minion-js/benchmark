import type { Bridge } from '../electron/preload';

export const THEMES = ['system', 'light', 'dark'] as const;

export type Theme = (typeof THEMES)[number];

export type WindowChange = { offsetX: number; offsetY: number; width: number };

export type Person = { id: number; name: string; avatar: string };

export type Chat = {
    id: number;
    title: string;
    avatar: string;
    isGroup: boolean;
    preview: string;
    time: number;
    unread: number;
};

export type Link = {
    url: string;
    site: string;
    title: string;
    description: string;
    image: string;
};

export type Photo = { file: string; width: number; height: number };

export type Video = Photo & { poster: string; seconds: number };

export type Voice = { file: string; seconds: number; wave: number[] };

type Base = { id: number; author: number; time: number };

export type VideoMessage = Base & { kind: 'video'; video: Video };

export type VoiceMessage = Base & { kind: 'voice'; voice: Voice };

export type PhotoMessage = Base & { kind: 'photo'; photo: Photo };

export type Message =
    | PhotoMessage
    | VideoMessage
    | VoiceMessage
    | (Base & { kind: 'text' | 'emoji'; text: string })
    | (Base & { kind: 'reply'; text: string; replyTo: number })
    | (Base & { kind: 'link'; text: string; link: Link })
    | (Base & { kind: 'sticker'; sticker: { file: string } });

declare global {
    interface Window {
        desktop: Bridge;
    }
}
