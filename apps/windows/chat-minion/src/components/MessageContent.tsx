import { type AnchorHandle, Image, Pressable, View } from 'minion-js';
import { measure } from 'minion-js/measure';
import type { ReactNode } from 'react';

import { getName, type LinkPreview, mediaUrl, type Message } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { formatDuration, formatTime } from '../utils/format.ts';
import { LINK_CARD_WIDTH, MEDIA_SIZE, TEXT_STYLES } from '../utils/metrics.ts';
import { useTheme } from '../utils/theme.ts';
import type { VoicePlayer } from '../utils/useVoicePlayer.ts';
import { AppText } from './AppText.tsx';
import { MediaPill } from './MediaPill.tsx';
import { VideoBubble } from './VideoBubble.tsx';
import { VoiceContent } from './VoiceContent.tsx';

const QUOTE_LABELS = {
    photo: 'Photo',
    video: 'Video',
    voice: 'Voice message',
    sticker: 'Sticker',
};

const MessageText = ({ text }: { text: string }) => {
    const { width } = measure.text(text, TEXT_STYLES.body, { allowFontScaling: false });

    // text that wraps shrinks to its longest line, but its bubble stays as wide as it may be
    return <AppText style={{ width, maxWidth: '100%' }}>{text}</AppText>;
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
                <Image
                    source={mediaUrl(link.image)}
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
    own: boolean;
    playing: boolean;
    videoLoaded: boolean;
    voice: VoicePlayer;
    anchor: AnchorHandle;
    actions: MessageActions;
};

export const MessageContent = ({
    message,
    quoted,
    authorName,
    own,
    playing,
    videoLoaded,
    voice,
    anchor,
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
        return (
            <Pressable
                accessibilityLabel='Photo'
                onPress={() => actions.onPhotoPress(message.id)}
                style={{
                    ...fit(message.photo, MEDIA_SIZE),
                    borderRadius: 14,
                    overflow: 'hidden',
                    backgroundColor: colors.placeholder,
                }}
            >
                <Image source={mediaUrl(message.photo.file)} style={{ flex: 1 }} />
                <MediaPill side='right' text={time} />
            </Pressable>
        );
    }

    if (message.kind === 'video') {
        return (
            <VideoBubble
                message={message}
                anchor={anchor}
                playing={playing}
                loaded={videoLoaded}
                positions={actions.videoPositions}
                onExpand={actions.onVideoExpand}
                onCollapse={actions.onVideoCollapse}
            />
        );
    }

    if (message.kind === 'sticker') {
        return (
            <>
                <Image
                    source={mediaUrl(message.sticker.file)}
                    style={{ width: 160, height: 160 }}
                />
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
                <MessageText text={message.text} />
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
                borderBottomLeftRadius: own ? 18 : 4,
                borderBottomRightRadius: own ? 4 : 18,
                backgroundColor: own ? colors.outgoing : colors.incoming,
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
