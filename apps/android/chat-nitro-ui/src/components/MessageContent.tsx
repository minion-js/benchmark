import { Image, View } from 'nitro-ui-renderer';

import { useConversation } from '../utils/conversation.ts';
import { getName, type LinkPreview, type Message, type PhotoMessage } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { formatDuration, formatTime } from '../utils/format.ts';
import { getImage } from '../utils/images.ts';
import { FILL, LINK_CARD_WIDTH, MEDIA_SIZE } from '../utils/metrics.ts';
import { useTheme } from '../utils/theme.ts';
import { AppText } from './AppText.tsx';
import { MediaPill } from './MediaPill.tsx';
import { Sticker } from './Sticker.tsx';
import { Touchable } from './Touchable.tsx';
import { VideoBubble } from './VideoBubble.tsx';
import { VoiceContent } from './VoiceContent.tsx';

const BUBBLE_RADIUS = 18;

const QUOTE_LABELS = {
    photo: 'Photo',
    video: 'Video',
    voice: 'Voice message',
    sticker: 'Sticker',
};

const Quote = ({ message }: { message: Message }) => {
    const { colors } = useTheme();
    const { onQuotePress } = useConversation();

    return (
        <Touchable
            onPress={() => onQuotePress(message.id)}
            layout={{
                height: 44,
                marginBottom: 6,
                paddingLeft: 11,
                paddingRight: 8,
                justifyContent: 'center',
                overflow: 'hidden',
            }}
            style={{ cornerRadius: 6, background: colors.inset }}
        >
            <View
                layout={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 }}
                style={{ background: colors.accent }}
            />
            <AppText
                variant='author'
                numberOfLines={1}
                text={getName(message.author)}
                color={colors.accent}
            />
            <AppText
                numberOfLines={1}
                text={'text' in message ? message.text : QUOTE_LABELS[message.kind]}
            />
        </Touchable>
    );
};

const LinkCard = ({ link }: { link: LinkPreview }) => {
    const { colors } = useTheme();

    return (
        <>
            <AppText
                numberOfLines={1}
                text={link.url}
                color={colors.accent}
                layout={{ maxWidth: LINK_CARD_WIDTH }}
            />
            <View
                layout={{
                    width: LINK_CARD_WIDTH,
                    maxWidth: '100%',
                    height: 88,
                    marginTop: 6,
                    padding: 8,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                }}
                style={{ cornerRadius: 8, background: colors.inset }}
            >
                <Image
                    image={getImage(link.image)}
                    layout={{ width: 72, height: 72, overflow: 'hidden' }}
                    style={{ cornerRadius: 6, background: colors.placeholder }}
                />
                <View layout={{ flex: 1 }}>
                    <AppText variant='name' numberOfLines={1} text={link.title} />
                    <AppText numberOfLines={1} text={link.description} color={colors.muted} />
                    <AppText
                        variant='small'
                        numberOfLines={1}
                        text={link.site}
                        color={colors.muted}
                    />
                </View>
            </View>
        </>
    );
};

const PhotoBubble = ({ message }: { message: PhotoMessage }) => {
    const { colors } = useTheme();
    const { onPhotoPress, onMenu } = useConversation();

    return (
        <Touchable
            onPress={() => onPhotoPress(message.id)}
            onLongPress={(recognizer) => onMenu(message, recognizer)}
            layout={{ ...fit(message.photo, MEDIA_SIZE), overflow: 'hidden' }}
            style={{ cornerRadius: 14, background: colors.placeholder }}
        >
            <Image image={getImage(message.photo.file)} layout={FILL} />
            <MediaPill side='right' text={formatTime(message.time)} />
        </Touchable>
    );
};

type MessageContentProps = {
    message: Message;
    quoted: Message | undefined;
    authorName: string | undefined;
    own: boolean;
};

export const MessageContent = ({ message, quoted, authorName, own }: MessageContentProps) => {
    const { colors } = useTheme();
    const { onMenu } = useConversation();

    if (message.kind === 'photo') return <PhotoBubble message={message} />;

    if (message.kind === 'video') return <VideoBubble message={message} />;

    const isVoice = message.kind === 'voice';
    const timeText = (
        <AppText
            variant='small'
            text={formatTime(message.time)}
            color={colors.muted}
            layout={{ alignSelf: isVoice ? 'auto' : 'flex-end' }}
        />
    );

    if (message.kind === 'sticker' || message.kind === 'emoji') {
        return (
            <Touchable onLongPress={(recognizer) => onMenu(message, recognizer)}>
                {message.kind === 'sticker' ? (
                    <Sticker sheet={message.sticker.sheet} />
                ) : (
                    <AppText variant='emoji' text={message.text} />
                )}
                {timeText}
            </Touchable>
        );
    }

    const background = own ? colors.outgoing : colors.incoming;
    const smallCorner = own ? 'bottomRight' : 'bottomLeft';

    return (
        <Touchable
            onLongPress={(recognizer) => onMenu(message, recognizer)}
            layout={{ paddingHorizontal: 12, paddingVertical: 8 }}
        >
            {/* a view has one radius for all its corners, so the small corner is a second view */}
            <View layout={FILL} style={{ cornerRadius: BUBBLE_RADIUS, background }} />
            <View
                layout={{
                    position: 'absolute',
                    [own ? 'right' : 'left']: 0,
                    bottom: 0,
                    width: BUBBLE_RADIUS,
                    height: BUBBLE_RADIUS,
                }}
                style={{ cornerRadius: 4, maskedCorners: [smallCorner], background }}
            />
            {authorName && (
                <AppText
                    variant='author'
                    numberOfLines={1}
                    text={authorName}
                    color={colors.accent}
                />
            )}
            {message.kind === 'voice' ? (
                <>
                    <VoiceContent message={message} />
                    <View layout={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <AppText
                            variant='small'
                            text={formatDuration(message.voice.seconds)}
                            color={colors.muted}
                        />
                        {timeText}
                    </View>
                </>
            ) : (
                <>
                    {quoted && <Quote message={quoted} />}
                    <AppText text={message.text} layout={{ alignSelf: 'flex-start' }} />
                    {message.kind === 'link' && <LinkCard link={message.link} />}
                    {timeText}
                </>
            )}
        </Touchable>
    );
};
