import { Android, type HybridObject } from 'nitro-core';

export * from '#nitro/MediaPlayer';

@Android({ language: 'kotlin', implementation: { className: 'HybridMediaPlayer' } })
export declare class MediaPlayer extends HybridObject {
    public constructor(url: string, isLooping: boolean, volume: number);
    readonly position: number;
    readonly playWhenReady: boolean;
    volume: number;
    play(): void;
    pause(): void;
    seekTo(seconds: number): void;
    setOnEnded(callback: (() => void) | undefined): void;
    release(): void;
}
