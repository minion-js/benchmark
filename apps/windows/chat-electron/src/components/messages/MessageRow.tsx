import { memo, type MouseEvent, type Ref } from 'react';

import type { Link, Message } from '../../types';
import { findPersonById, nameOf, textOf } from '../../utils/data';
import { hasBubble, mediaSizeOf } from '../../utils/messageLayout';
import { formatDate, formatDuration, formatTime } from '../../utils/time';
import { RemoteImage } from '../RemoteImage';
import { useListActions } from './listContext';
import { VideoContent } from './VideoContent';
import { VoiceContent } from './VoiceContent';

const KIND_LABELS: Partial<Record<Message['kind'], string>> = {
    photo: 'Photo',
    video: 'Video',
    voice: 'Voice message',
    sticker: 'Sticker',
};

type Props = {
    ref: Ref<HTMLDivElement>;
    index: number;
    message: Message;
    original?: Message;
    isGroup: boolean;
    startsDay: boolean;
    hasAvatar: boolean;
    hasName: boolean;
    gap: number;
};

const Quote = ({ original }: { original: Message }) => {
    const { showMessage } = useListActions();

    return (
        <button type="button" className="quote" onClick={() => showMessage(original.id - 1)}>
            <span className="author ellipsis">{nameOf(original.author)}</span>
            <span className="ellipsis">{textOf(original) || KIND_LABELS[original.kind]}</span>
        </button>
    );
};

const LinkCard = ({ link }: { link: Link }) => (
    <>
        <span className="url ellipsis">{link.url}</span>
        <span className="card">
            <RemoteImage className="card__image" file={link.image} width={72} height={72} />
            <span className="card__text">
                <span className="name ellipsis">{link.title}</span>
                <span className="muted ellipsis">{link.description}</span>
                <span className="small muted ellipsis">{link.site}</span>
            </span>
        </span>
    </>
);

const MessageContent = ({
    message,
    index,
    original,
}: Pick<Props, 'message' | 'index' | 'original'>) => {
    const { openPhoto } = useListActions();
    const time = <time className="time small muted">{formatTime(message.time)}</time>;

    switch (message.kind) {
        case 'emoji':
            return (
                <>
                    <span className="emoji">{message.text}</span>
                    {time}
                </>
            );
        case 'sticker':
            return (
                <>
                    <RemoteImage
                        className="sticker"
                        file={message.sticker.file}
                        width={160}
                        height={160}
                    />
                    {time}
                </>
            );
        case 'photo':
            return (
                <div
                    className="media"
                    style={mediaSizeOf(message.photo)}
                    data-photo={message.id}
                    onClick={(event) => openPhoto(index, event.currentTarget)}
                >
                    <RemoteImage
                        className="media__image"
                        file={message.photo.file}
                        decoding="async"
                    />
                    <time className="pill pill--right small">{formatTime(message.time)}</time>
                </div>
            );
        case 'video':
            return <VideoContent message={message} index={index} />;
        case 'voice':
            return (
                <>
                    <VoiceContent message={message} />
                    <span className="voice__footer small muted">
                        {formatDuration(message.voice.seconds)}
                        {time}
                    </span>
                </>
            );
        case 'reply':
            return (
                <>
                    <Quote original={original!} />
                    <span className="text">{message.text}</span>
                    {time}
                </>
            );
        case 'link':
            return (
                <>
                    <span className="text">{message.text}</span>
                    <LinkCard link={message.link} />
                    {time}
                </>
            );
        default:
            return (
                <>
                    <span className="text">{message.text}</span>
                    {time}
                </>
            );
    }
};

export const MessageRow = memo(
    ({ ref, index, message, original, isGroup, startsDay, hasAvatar, hasName, gap }: Props) => {
        const { openMenu } = useListActions();
        const isOwn = message.author === 0;
        const classes = [
            'content',
            hasBubble(message) && 'bubble',
            isOwn && 'content--own',
            isGroup && !isOwn && 'content--indented',
        ];

        const handleContextMenu = (event: MouseEvent) =>
            openMenu({ message, x: event.clientX, y: event.clientY });

        return (
            <div ref={ref} className="row" data-index={index} style={{ paddingTop: gap }}>
                {startsDay && <div className="day small">{formatDate(message.time)}</div>}
                <div className="row__line">
                    {hasAvatar && (
                        <RemoteImage
                            className="round row__avatar"
                            file={findPersonById(message.author).avatar}
                            width={32}
                            height={32}
                        />
                    )}
                    <div
                        className={classes.filter(Boolean).join(' ')}
                        onContextMenu={handleContextMenu}
                    >
                        {hasName && (
                            <span className="author ellipsis">{nameOf(message.author)}</span>
                        )}
                        <MessageContent message={message} index={index} original={original} />
                    </div>
                </div>
            </div>
        );
    },
);
