import { View, type ViewRef } from 'nitro-ui-renderer';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useConversation } from '../utils/conversation.ts';
import { getAvatar, getName, type Message, USER_ID } from '../utils/data.ts';
import { formatDate } from '../utils/format.ts';
import { MAX_BUBBLE_WIDTH, SIDE_MARGIN } from '../utils/metrics.ts';
import { MESSAGE_DURATION, runMotion } from '../utils/motion.ts';
import { useTheme } from '../utils/theme.ts';
import { AppText } from './AppText.tsx';
import { Avatar } from './Avatar.tsx';
import { MessageContent } from './MessageContent.tsx';

const ENTER_OFFSET = 12;
const GROUP_INDENT = 40;

const EnteringRow = ({ children }: { children: ReactNode }) => {
    const row = useRef<ViewRef>(null);

    // the list scrolls up by the height of the row at the same time
    useEffect(
        () =>
            runMotion({
                duration: MESSAGE_DURATION,
                onFrame: (progress) => {
                    const view = row.current!;
                    const offset = ENTER_OFFSET - view.getFrame().height;

                    view.setTranslation(0, offset * (1 - progress), 0);
                    view.opacity = progress;
                },
            }),
        [],
    );

    return (
        <View ref={row} style={{ opacity: 0 }}>
            {children}
        </View>
    );
};

const DayPill = ({ time }: { time: number }) => {
    const { colors } = useTheme();

    return (
        <View
            layout={{
                alignSelf: 'center',
                height: 24,
                marginVertical: 12,
                paddingHorizontal: 10,
                justifyContent: 'center',
            }}
            style={{ cornerRadius: 12, background: colors.background }}
        >
            <AppText variant='small' text={formatDate(time)} color={colors.muted} />
        </View>
    );
};

export type MessageRowProps = {
    message: Message;
    previous: Message | undefined;
    quoted: Message | undefined;
};

export const MessageRow = ({ message, previous, quoted }: MessageRowProps) => {
    const { isGroup, mounted, enteringIds } = useConversation();
    const [shouldEnter] = useState(() => enteringIds.delete(message.id));
    const bubble = useRef<ViewRef>(null);
    const isOwn = message.author === USER_ID;
    const isNewDay = !previous || formatDate(previous.time) !== formatDate(message.time);
    const isRunStart = isNewDay || previous.author !== message.author;
    const isIncomingInGroup = isGroup && !isOwn;
    const showsAuthor = isIncomingInGroup && isRunStart;

    useLayoutEffect(() => {
        mounted.set(message.id, { message, view: bubble.current! });

        return () => {
            mounted.delete(message.id);
        };
    }, [mounted, message]);

    const getGap = () => {
        if (isNewDay) return 0;

        return isRunStart ? 12 : 4;
    };

    const row = (
        <View layout={{ paddingTop: getGap() }}>
            {isNewDay && <DayPill time={message.time} />}
            <View
                layout={{
                    flexDirection: 'row',
                    justifyContent: isOwn ? 'flex-end' : 'flex-start',
                    paddingLeft: SIDE_MARGIN + (isIncomingInGroup ? GROUP_INDENT : 0),
                    paddingRight: SIDE_MARGIN,
                }}
            >
                {showsAuthor && (
                    <View layout={{ position: 'absolute', left: SIDE_MARGIN, top: 0 }}>
                        <Avatar file={getAvatar(message.author)} size={32} />
                    </View>
                )}
                <View ref={bubble} layout={{ flexShrink: 1, maxWidth: MAX_BUBBLE_WIDTH }}>
                    <MessageContent
                        message={message}
                        quoted={quoted}
                        authorName={showsAuthor ? getName(message.author) : undefined}
                        own={isOwn}
                    />
                </View>
            </View>
        </View>
    );

    return shouldEnter ? <EnteringRow>{row}</EnteringRow> : row;
};
