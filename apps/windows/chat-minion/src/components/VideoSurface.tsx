import { Image, VideoView } from 'minion-js';
import type { VideoPlayer } from 'minion-js/video';
import type { ReactNode } from 'react';

import { mediaUrl, type Video } from '../utils/data.ts';

const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 } as const;

type VideoSurfaceProps = {
    video: Video;
    player: VideoPlayer | undefined;
    fit: 'contain' | 'cover';
    children?: ReactNode;
};

export const VideoSurface = ({ video, player, fit, children }: VideoSurfaceProps) => (
    <>
        <Image source={mediaUrl(video.poster)} resizeMode={fit} style={FILL} />
        {player && (
            <VideoView
                player={player}
                nativeControls={false}
                contentFit={fit}
                pointerEvents='none'
                style={FILL}
            />
        )}
        {children}
    </>
);
