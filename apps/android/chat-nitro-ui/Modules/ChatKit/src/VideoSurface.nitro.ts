import { Android } from 'nitro-core';
import type { View } from 'nitro-ui-renderer/hybrids';

import type { MediaPlayer } from './MediaPlayer.nitro';

export * from '#nitro/VideoSurface';

@Android({ language: 'kotlin', implementation: { className: 'HybridVideoSurface' } })
export declare class VideoSurface extends View {
    public constructor();
    attach(player: MediaPlayer): void;
}
