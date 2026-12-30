import { registerView, type SharedViewProps, viewPropsSetters } from 'nitro-ui-renderer';

import type { MediaPlayer } from './MediaPlayer.nitro';
import { VideoSurface } from './VideoSurface.nitro';

type VideoViewProps = Omit<SharedViewProps, 'children'> & {
    // undefined leaves the last frame on the view
    player?: MediaPlayer;
};

declare module 'nitro-ui-renderer' {
    interface ViewDefinitionMap {
        VideoSurface: { view: VideoSurface; props: VideoViewProps };
    }
}

export { MediaPlayer } from './MediaPlayer.nitro';
export { Platform } from './Platform.nitro';

export const VideoView = registerView('VideoSurface', () => new VideoSurface(), {
    ...viewPropsSetters,
    player: (view, player) => {
        if (player) view.attach(player);
    },
});
