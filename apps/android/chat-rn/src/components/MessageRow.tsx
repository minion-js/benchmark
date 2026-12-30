import { memo, type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, useLongPressGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { getAvatar, getName, type Message, USER_ID } from '../utils/data';
import { formatDate } from '../utils/format';
import { MAX_BUBBLE_WIDTH, SIDE_MARGIN } from '../utils/metrics';
import { EASING, MESSAGE_DURATION } from '../utils/motion';
import { useTheme } from '../utils/theme';
import type { VoicePlayer } from '../utils/useVoicePlayer';
import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { type MessageActions, MessageContent } from './MessageContent';
import type { MenuTarget } from './MessageMenu';

const ENTER_OFFSET = 12;
const GROUP_INDENT = 40;
const LONG_PRESS_DURATION = 500;
const TIMING = { duration: MESSAGE_DURATION, easing: EASING };

type EnteringRowProps = { enteredAt: number | undefined; children: ReactNode };

const EnteringRow = ({ enteredAt, children }: EnteringRowProps) => {
    // a row that is built again later stands still
    const [shouldEnter] = useState(
        () => enteredAt !== undefined && Date.now() - enteredAt < MESSAGE_DURATION,
    );
    const hasStarted = useSharedValue(false);
    const offset = useSharedValue(0);
    const opacity = useSharedValue(shouldEnter ? 0 : 1);
    const style = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: offset.value }],
    }));

    // the list scrolls up by the height of the row at the same time
    const startMotion = (height: number) => {
        if (!shouldEnter || hasStarted.value) return;

        hasStarted.value = true;
        offset.value = ENTER_OFFSET - height;
        offset.value = withTiming(0, TIMING);
        opacity.value = withTiming(1, TIMING);
    };

    return (
        <Animated.View
            onLayout={({ nativeEvent }) => startMotion(nativeEvent.layout.height)}
            style={style}
        >
            {children}
        </Animated.View>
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

type MessageRowProps = {
    message: Message;
    previous: Message | undefined;
    quoted: Message | undefined;
    isGroup: boolean;
    // the time at which the message came in at the end of the list
    enteredAt: number | undefined;
    isPlaying: boolean;
    voice: VoicePlayer;
    actions: MessageActions;
    onLongPress: (target: MenuTarget) => void;
};

export const MessageRow = memo(
    ({
        message,
        previous,
        quoted,
        isGroup,
        enteredAt,
        isPlaying,
        voice,
        actions,
        onLongPress,
    }: MessageRowProps) => {
        const isOwn = message.author === USER_ID;
        const isNewDay = !previous || formatDate(previous.time) !== formatDate(message.time);
        const isRunStart = isNewDay || previous.author !== message.author;
        const showsAuthor = isGroup && !isOwn && isRunStart;
        const longPress = useLongPressGesture({
            minDuration: LONG_PRESS_DURATION,
            runOnJS: true,
            onActivate: ({ absoluteX, absoluteY }) =>
                onLongPress({ message, x: absoluteX, y: absoluteY }),
        });

        const getGap = () => {
            if (isNewDay) return 0;

            return isRunStart ? 12 : 4;
        };

        return (
            // the key keeps the motion of another message out of a recycled row
            <EnteringRow key={enteredAt} enteredAt={enteredAt}>
                <View style={{ paddingTop: getGap() }}>
                    {isNewDay && <DayPill time={message.time} />}
                    <View
                        style={{
                            flexDirection: 'row',
                            justifyContent: isOwn ? 'flex-end' : 'flex-start',
                            paddingLeft: SIDE_MARGIN + (isGroup && !isOwn ? GROUP_INDENT : 0),
                            paddingRight: SIDE_MARGIN,
                        }}
                    >
                        {showsAuthor && (
                            <View style={{ position: 'absolute', left: SIDE_MARGIN, top: 0 }}>
                                <Avatar file={getAvatar(message.author)} size={32} />
                            </View>
                        )}
                        <GestureDetector gesture={longPress}>
                            <View
                                collapsable={false}
                                style={{ flexShrink: 1, maxWidth: MAX_BUBBLE_WIDTH }}
                            >
                                <MessageContent
                                    message={message}
                                    quoted={quoted}
                                    authorName={showsAuthor ? getName(message.author) : undefined}
                                    isOwn={isOwn}
                                    isPlaying={isPlaying}
                                    voice={voice}
                                    actions={actions}
                                />
                            </View>
                        </GestureDetector>
                    </View>
                </View>
            </EnteringRow>
        );
    },
);
