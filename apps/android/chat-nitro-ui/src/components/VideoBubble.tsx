import { VideoView } from 'app-chatkit';
import { Image } from 'nitro-ui-renderer';

import volumeOff from '../assets/volume-off.svg';
import { useConversation } from '../utils/conversation.ts';
import type { VideoMessage } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { formatDuration, formatTime } from '../utils/format.ts';
import { getImage } from '../utils/images.ts';
import { FILL, MEDIA_SIZE } from '../utils/metrics.ts';
import { useTheme } from '../utils/theme.ts';
import { MediaPill } from './MediaPill.tsx';
import { Touchable } from './Touchable.tsx';

export const VideoBubble = ({ message }: { message: VideoMessage }) => {
    const { colors } = useTheme();
    const { videoPlayers, expandedVideoId, onVideoPress, onMenu } = useConversation();
    const { id, video, time } = message;
    const player = videoPlayers.get(id);

    return (
        <Touchable
            onPress={() => onVideoPress(message)}
            onLongPress={(recognizer) => onMenu(message, recognizer)}
            layout={{ ...fit(video, MEDIA_SIZE), overflow: 'hidden' }}
            style={{ cornerRadius: 14, background: colors.placeholder }}
        >
            <Image image={getImage(video.poster)} layout={FILL} />
            {player && (
                <VideoView player={expandedVideoId === id ? undefined : player} layout={FILL} />
            )}
            <MediaPill side='left' text={formatDuration(video.seconds)}>
                <Image
                    image={volumeOff}
                    layout={{ width: 14, height: 14 }}
                    style={{ tintColor: '#FFFFFF' }}
                />
            </MediaPill>
            <MediaPill side='right' text={formatTime(time)} />
        </Touchable>
    );
};
