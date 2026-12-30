import { type ReactNode, useContext, useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';

import { getName, type LinkPreview, type Message, type PhotoMessage } from '../utils/data';
import { fit } from '../utils/fit';
import { formatDuration, formatTime } from '../utils/format';
import type { ViewRef } from '../utils/layout';
import { LINK_CARD_WIDTH, MEDIA_SIZE } from '../utils/metrics';
import { PlacesContext } from '../utils/places';
import { useTheme } from '../utils/theme';
import type { VoicePlayer } from '../utils/useVoicePlayer';
import { AppText } from './AppText';
import { MediaImage } from './MediaImage';
import { MediaPill } from './MediaPill';
import { VideoBubble } from './VideoBubble';
import { VoiceContent } from './VoiceContent';

const QUOTE_LABELS = {
    photo: 'Photo',
    video: 'Video',
    voice: 'Voice message',
    sticker: 'Sticker',
};

const Quote = ({ message, onPress }: { message: Message; onPress: () => void }) => {
    const { colors } = useTheme();

    return (
        <Pressable
            onPress={onPress}
            style={{
                height: 44,
                marginBottom: 6,
                paddingLeft: 11,
                paddingRight: 8,
                justifyContent: 'center',
                borderRadius: 6,
                overflow: 'hidden',
                backgroundColor: colors.inset,
            }}
        >
            <View
                style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 3,
                    backgroundColor: colors.accent,
                }}
            />
            <AppText variant='author' numberOfLines={1} style={{ color: colors.accent }}>
                {getName(message.author)}
            </AppText>
            <AppText numberOfLines={1}>
                {'text' in message ? message.text : QUOTE_LABELS[message.kind]}
            </AppText>
        </Pressable>
    );
};

const LinkCard = ({ link }: { link: LinkPreview }) => {
    const { colors } = useTheme();

    return (
        <>
            <AppText numberOfLines={1} style={{ maxWidth: LINK_CARD_WIDTH, color: colors.accent }}>
                {link.url}
            </AppText>
            <View
                style={{
                    width: LINK_CARD_WIDTH,
                    maxWidth: '100%',
                    height: 88,
                    marginTop: 6,
                    padding: 8,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    borderRadius: 8,
                    backgroundColor: colors.inset,
                }}
            >
                <MediaImage
                    file={link.image}
                    style={{
                        width: 72,
                        height: 72,
                        borderRadius: 6,
                        backgroundColor: colors.placeholder,
                    }}
                />
                <View style={{ flex: 1 }}>
                    <AppText variant='name' numberOfLines={1}>
                        {link.title}
                    </AppText>
                    <AppText numberOfLines={1} style={{ color: colors.muted }}>
                        {link.description}
                    </AppText>
                    <AppText variant='small' numberOfLines={1} style={{ color: colors.muted }}>
                        {link.site}
                    </AppText>
                </View>
            </View>
        </>
    );
};

type PhotoBubbleProps = { message: PhotoMessage; onPress: (id: number) => void };

const PhotoBubble = ({ message: { id, photo, time }, onPress }: PhotoBubbleProps) => {
    const { colors } = useTheme();
    const places = useContext(PlacesContext);
    const place = useRef<ViewRef>(null);

    useEffect(() => {
        places.set(id, place);

        return () => {
            if (places.get(id) === place) places.delete(id);
        };
    }, [places, id]);

    return (
        <Pressable
            ref={place}
            accessibilityLabel='Photo'
            onPress={() => onPress(id)}
            style={{
                ...fit(photo, MEDIA_SIZE),
                borderRadius: 14,
                overflow: 'hidden',
                backgroundColor: colors.placeholder,
            }}
        >
            <MediaImage file={photo.file} style={{ flex: 1 }} />
            <MediaPill side='right' text={formatTime(time)} />
        </Pressable>
    );
};

export type MessageActions = {
    videoPositions: Map<number, number>;
    onQuotePress: (id: number) => void;
    onPhotoPress: (id: number) => void;
    onVideoExpand: (id: number) => void;
    onVideoCollapse: () => void;
};

type MessageContentProps = {
    message: Message;
    quoted: Message | undefined;
    authorName: string | undefined;
    isOwn: boolean;
    isPlaying: boolean;
    voice: VoicePlayer;
    actions: MessageActions;
};

export const MessageContent = ({
    message,
    quoted,
    authorName,
    isOwn,
    isPlaying,
    voice,
    actions,
}: MessageContentProps) => {
    const { colors } = useTheme();
    const time = formatTime(message.time);
    const timeText = (
        <AppText
            variant='small'
            style={{
                alignSelf: message.kind === 'voice' ? 'auto' : 'flex-end',
                color: colors.muted,
            }}
        >
            {time}
        </AppText>
    );

    if (message.kind === 'photo') {
        return <PhotoBubble message={message} onPress={actions.onPhotoPress} />;
    }

    if (message.kind === 'video') {
        return (
            <VideoBubble
                key={message.id}
                message={message}
                isPlaying={isPlaying}
                positions={actions.videoPositions}
                onExpand={actions.onVideoExpand}
                onCollapse={actions.onVideoCollapse}
            />
        );
    }

    if (message.kind === 'sticker') {
        return (
            <>
                <MediaImage file={message.sticker.file} style={{ width: 160, height: 160 }} />
                {timeText}
            </>
        );
    }

    if (message.kind === 'emoji') {
        return (
            <>
                <AppText variant='emoji'>{message.text}</AppText>
                {timeText}
            </>
        );
    }

    const renderBody = (): ReactNode => {
        if (message.kind === 'voice') return <VoiceContent message={message} voice={voice} />;

        return (
            <>
                {quoted && (
                    <Quote message={quoted} onPress={() => actions.onQuotePress(quoted.id)} />
                )}
                <AppText>{message.text}</AppText>
                {message.kind === 'link' && <LinkCard link={message.link} />}
            </>
        );
    };

    return (
        <View
            style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 18,
                borderBottomLeftRadius: isOwn ? 18 : 4,
                borderBottomRightRadius: isOwn ? 4 : 18,
                backgroundColor: isOwn ? colors.outgoing : colors.incoming,
            }}
        >
            {authorName && (
                <AppText variant='author' numberOfLines={1} style={{ color: colors.accent }}>
                    {authorName}
                </AppText>
            )}
            {renderBody()}
            {message.kind === 'voice' ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText variant='small' style={{ color: colors.muted }}>
                        {formatDuration(message.voice.seconds)}
                    </AppText>
                    {timeText}
                </View>
            ) : (
                timeText
            )}
        </View>
    );
};
