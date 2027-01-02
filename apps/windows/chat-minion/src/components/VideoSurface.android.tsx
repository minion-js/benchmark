import { Image, VideoView } from 'minion-js';
import type { VideoPlayer, VideoState } from 'minion-js/video';
import { type ReactNode, useEffect, useState } from 'react';

import { mediaUrl, type Video } from '../utils/data.ts';

const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 } as const;

// players that have drawn a frame, so that the way to full screen and back shows no poster
const startedPlayers = new WeakSet<VideoPlayer>();

type VideoSurfaceProps = {
    video: Video;
    player: VideoPlayer | undefined;
    fit: 'contain' | 'cover';
    children?: ReactNode;
};

export const VideoSurface = ({ video, player, fit, children }: VideoSurfaceProps) => {
    const [, setHasStarted] = useState(false);
    const poster = <Image source={mediaUrl(video.poster)} contentFit={fit} style={FILL} />;

    useEffect(() => {
        if (!player) return;

        const handleState = ({ width }: VideoState) => {
            // the size comes with the first frame, playing starts before it
            if (!width) return;

            startedPlayers.add(player);
            setHasStarted(true);
        };

        handleState(player.state);

        return player.on('state', handleState);
    }, [player]);

    if (!player) {
        return (
            <>
                {poster}
                {children}
            </>
        );
    }

    // only children of the view lie above the video on Android
    return (
        <VideoView player={player} contentFit={fit} style={FILL}>
            {!startedPlayers.has(player) && poster}
            {children}
        </VideoView>
    );
};
