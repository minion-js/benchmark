import { type AnchorHandle, Anchor, useAnchor, View } from 'minion-js';
import { useAnimatedStyle, useSharedValue, withTiming } from 'minion-js/motion';
import { memo, type ReactNode, useEffect, useState } from 'react';

import { getAvatar, getName, type Message, USER_ID } from '../utils/data.ts';
import { formatDate } from '../utils/format.ts';
import { MAX_BUBBLE_WIDTH, SIDE_MARGIN } from '../utils/metrics.ts';
import { EASING, MESSAGE_DURATION } from '../utils/motion.ts';
import { useTheme } from '../utils/theme.ts';
import type { VoicePlayer } from '../utils/useVoicePlayer.ts';
import { AppText } from './AppText.tsx';
import { Avatar } from './Avatar.tsx';
import { type MessageActions, MessageContent } from './MessageContent.tsx';
import { MessageMenu } from './MessageMenu.tsx';

const ENTER_OFFSET = 12;
const GROUP_INDENT = 40;
const TIMING = { duration: MESSAGE_DURATION, easing: EASING };

const EnteringRow = ({ children }: { children: ReactNode }) => {
    const offset = useSharedValue(0);
    const opacity = useSharedValue(0);
    const style = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: offset.value }],
    }));

    // the list scrolls up by the height of the row at the same time
    const startMotion = (height: number) => {
        offset.value = ENTER_OFFSET - height;
        offset.value = withTiming(0, TIMING);
        opacity.value = withTiming(1, TIMING);
    };

    return (
        <View onLayout={({ nativeEvent }) => startMotion(nativeEvent.layout.height)} style={style}>
            {children}
        </View>
    );
};

const DayPill = ({ time }: { time: number }) => {
    const { colors } = useTheme();

    return (
        <View
            style={{
                alignSelf: 'center',
                height: 24,
                marginVertical: 12,
                paddingHorizontal: 10,
                justifyContent: 'center',
                borderRadius: 12,
                backgroundColor: colors.background,
            }}
        >
            <AppText variant='small' style={{ color: colors.muted }}>
                {formatDate(time)}
            </AppText>
        </View>
    );
};

export type MountedMessage = { message: Message; anchor: AnchorHandle };

type MessageRowProps = {
    message: Message;
    previous: Message | undefined;
    quoted: Message | undefined;
    group: boolean;
    entering: boolean;
    playing: boolean;
    videoLoaded: boolean;
    voice: VoicePlayer;
    mounted: Map<number, MountedMessage>;
    actions: MessageActions;
    // the place of the bubble in the content of the list
    onBubbleLayout: ((y: number, height: number) => void) | undefined;
};

export const MessageRow = memo(
    ({
        message,
        previous,
        quoted,
        group,
        entering,
        playing,
        videoLoaded,
        voice,
        mounted,
        actions,
        onBubbleLayout,
    }: MessageRowProps) => {
        const anchor = useAnchor();
        const [shouldEnter] = useState(entering);
        const isOwn = message.author === USER_ID;
        const isNewDay = !previous || formatDate(previous.time) !== formatDate(message.time);
        const isRunStart = isNewDay || previous.author !== message.author;
        const showsAuthor = group && !isOwn && isRunStart;

        useEffect(() => {
            mounted.set(message.id, { message, anchor });

            return () => {
                mounted.delete(message.id);
            };
        }, [mounted, message, anchor]);

        const getGap = () => {
            if (isNewDay) return 0;

            return isRunStart ? 12 : 4;
        };

        const row = (
            <View style={{ paddingTop: getGap() }}>
                {isNewDay && <DayPill time={message.time} />}
                <View
                    style={{
                        flexDirection: 'row',
                        justifyContent: isOwn ? 'flex-end' : 'flex-start',
                        paddingLeft: SIDE_MARGIN + (group && !isOwn ? GROUP_INDENT : 0),
                        paddingRight: SIDE_MARGIN,
                    }}
                >
                    {showsAuthor && (
                        <View style={{ position: 'absolute', left: SIDE_MARGIN, top: 0 }}>
                            <Avatar file={getAvatar(message.author)} size={32} />
                        </View>
                    )}
                    <Anchor
                        anchor={anchor}
                        onLayout={
                            onBubbleLayout &&
                            (({ nativeEvent: { contentLayout } }) =>
                                onBubbleLayout(contentLayout.y, contentLayout.height))
                        }
                        style={{ flexShrink: 1, maxWidth: MAX_BUBBLE_WIDTH }}
                    >
                        <MessageMenu message={message}>
                            <MessageContent
                                message={message}
                                quoted={quoted}
                                authorName={showsAuthor ? getName(message.author) : undefined}
                                own={isOwn}
                                playing={playing}
                                videoLoaded={videoLoaded}
                                voice={voice}
                                anchor={anchor}
                                actions={actions}
                            />
                        </MessageMenu>
                    </Anchor>
                </View>
            </View>
        );

        return shouldEnter ? <EnteringRow>{row}</EnteringRow> : row;
    },
);
