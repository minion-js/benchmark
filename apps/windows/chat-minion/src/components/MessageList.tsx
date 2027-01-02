import {
    Anchor,
    Iconify,
    Pressable,
    ScrollView,
    useAnchor,
    View,
    VirtualizedList,
} from 'minion-js';
import { systemMetrics } from 'minion-js/system-metrics';
import {
    type ComponentProps,
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import type { Message } from '../utils/data.ts';
import { EASING, MESSAGE_DURATION } from '../utils/motion.ts';
import { useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';
import { useVisibleVideo } from '../utils/useVisibleVideo.ts';
import type { VoicePlayer } from '../utils/useVoicePlayer.ts';
import { WHEEL_STEP } from '../utils/wheel.ts';
import { AppText } from './AppText.tsx';
import type { MessageActions } from './MessageContent.tsx';
import { MessageRow, type MountedMessage } from './MessageRow.tsx';

const ESTIMATED_ROW_HEIGHT = 90;
const END_DISTANCE = 80;
// a scroll beyond the content stops at its end
const END = Number.MAX_SAFE_INTEGER;

export type JumpTarget = { id: number; closesKeyboard: boolean };

type MessageListProps = {
    messages: Message[];
    group: boolean;
    voice: VoicePlayer;
    mounted: Map<number, MountedMessage>;
    // something lies over the messages, so their video rests
    covered: boolean;
    // a new object scrolls to this message and centres it
    target: JumpTarget | undefined;
    onQuotePress: (id: number) => void;
    onPhotoPress: (id: number) => void;
};

export const MessageList = ({
    messages,
    group,
    voice,
    mounted,
    covered,
    target,
    onQuotePress,
    onPhotoPress,
}: MessageListProps) => {
    const { colors } = useTheme();
    const { left, right } = useBarInsets();
    const area = useAnchor();
    const [scrollTo, setScrollTo] = useState<ComponentProps<typeof ScrollView>['scrollTo']>({
        offset: END,
        duration: 0,
    });
    const [unseenCount, setUnseenCount] = useState(0);
    const [reachedTarget, setReachedTarget] = useState<JumpTarget>();
    const [videoPositions] = useState(() => new Map<number, number>());
    const { playingId, loadedIds, handleMove, expand, collapse } = useVisibleVideo(
        area,
        mounted,
        covered,
    );
    const isAtEnd = useRef(true);
    const appendedAt = useRef(-Infinity);
    const offset = useRef(0);
    // the keyboard that closes after a jump only uncovers more rows
    const keepsTop = useRef(false);
    // full is the height of the area without the keyboard
    const heights = useRef({ area: 0, full: 0, content: 0 });
    const initialCount = useRef(messages.length);
    // sent messages have ids below 0, the server does not know them
    const messageCount = useRef(messages.length);
    const jump = target === reachedTarget ? undefined : target;

    const itemKeys = useMemo(() => messages.map(({ id }) => id), [messages]);

    const actions = useMemo<MessageActions>(
        () => ({
            videoPositions,
            onQuotePress,
            onPhotoPress,
            onVideoExpand: expand,
            onVideoCollapse: collapse,
        }),
        [videoPositions, onQuotePress, onPhotoPress, expand, collapse],
    );

    useLayoutEffect(() => {
        const added = messages.length - messageCount.current;

        messageCount.current = messages.length;

        if (!added) return;

        if (messages.at(-1)!.id < 0) isAtEnd.current = true;

        if (isAtEnd.current) appendedAt.current = performance.now();
        else setUnseenCount((count) => count + added);
    }, [messages]);

    useEffect(() => {
        const frame = requestAnimationFrame(() => setReachedTarget(target));

        return () => cancelAnimationFrame(frame);
    }, [target]);

    // runs again when a row above gets its real height, all before the next picture
    const handleTargetLayout = useCallback(
        (y: number, height: number) => {
            const { area: areaHeight, full, content } = heights.current;
            const shownHeight = jump!.closesKeyboard ? full : areaHeight;
            const centred = y + (height - shownHeight) / 2;

            isAtEnd.current = false;
            keepsTop.current = shownHeight > areaHeight;
            offset.current = Math.max(0, Math.min(content - shownHeight, centred));
            setScrollTo({ offset: offset.current, duration: 0 });
        },
        [jump],
    );

    const scrollToEnd = () => {
        const isEntering = performance.now() - appendedAt.current < MESSAGE_DURATION;

        setScrollTo({
            offset: END,
            duration: isEntering ? MESSAGE_DURATION : 0,
            easing: EASING,
        });
    };

    const handleScroll = ({ offsetY }: { offsetY: number }) => {
        const { area: areaHeight, content: contentHeight } = heights.current;
        const isNearEnd = contentHeight - areaHeight - offsetY <= END_DISTANCE;

        // only the reader scrolls up, the way to the end always leads down
        if (isNearEnd) isAtEnd.current = true;
        else if (offsetY < offset.current) isAtEnd.current = false;

        if (isNearEnd) setUnseenCount(0);

        offset.current = offsetY;
        handleMove();
    };

    const handleAreaLayout = (height: number) => {
        const change = heights.current.area - height;

        heights.current.area = height;

        if (!systemMetrics.current.keyboardHeight) heights.current.full = height;
        if (change > 0) keepsTop.current = false;

        if (isAtEnd.current) scrollToEnd();
        else if (!keepsTop.current)
            setScrollTo({ offset: Math.max(0, offset.current + change), duration: 0 });
    };

    const handleContentLayout = (height: number) => {
        heights.current.content = height;

        // rows that turn out lower than estimated also move the list up, without the reader
        if (height - heights.current.area - offset.current <= END_DISTANCE) isAtEnd.current = true;

        if (isAtEnd.current) scrollToEnd();

        handleMove();
    };

    const renderItem = useCallback(
        (index: number) => {
            const message = messages[index];

            return (
                <MessageRow
                    message={message}
                    previous={messages[index - 1]}
                    quoted={
                        message.kind === 'reply'
                            ? messages.find(({ id }) => id === message.replyTo)
                            : undefined
                    }
                    group={group}
                    entering={
                        index >= initialCount.current &&
                        index === messages.length - 1 &&
                        (isAtEnd.current || message.id < 0)
                    }
                    playing={message.id === playingId}
                    videoLoaded={loadedIds.includes(message.id)}
                    voice={voice}
                    mounted={mounted}
                    actions={actions}
                    onBubbleLayout={message.id === jump?.id ? handleTargetLayout : undefined}
                />
            );
        },
        [messages, group, playingId, loadedIds, voice, mounted, actions, jump, handleTargetLayout],
    );

    return (
        <Anchor
            anchor={area}
            pointerEvents={covered ? 'none' : 'auto'}
            style={{ flex: 1, overflow: 'hidden', backgroundColor: colors.canvas }}
        >
            <ScrollView
                wheelStep={WHEEL_STEP}
                scrollTo={scrollTo}
                onScroll={handleScroll}
                onLayout={({ layout }) => handleAreaLayout(layout.height)}
                style={{ flex: 1 }}
            >
                <View
                    onLayout={({ layout }) => handleContentLayout(layout.height)}
                    style={{ paddingLeft: left, paddingRight: right, paddingBottom: 12 }}
                >
                    <VirtualizedList
                        itemKeys={itemKeys}
                        estimatedItemSize={ESTIMATED_ROW_HEIGHT}
                        retainedItemKey={jump?.id}
                        renderItem={renderItem}
                    />
                </View>
            </ScrollView>
            {unseenCount > 0 && (
                <Pressable
                    accessibilityLabel='Newest messages'
                    onPress={() => {
                        isAtEnd.current = true;
                        scrollToEnd();
                    }}
                    style={{
                        position: 'absolute',
                        right: 16 + right,
                        bottom: 16,
                        width: 40,
                        height: 40,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 20,
                        backgroundColor: colors.background,
                    }}
                >
                    <Iconify icon='mdi:arrow-down' size={16} color={colors.muted} />
                    <AppText variant='small' style={{ color: colors.accent }}>
                        {unseenCount}
                    </AppText>
                </Pressable>
            )}
        </Anchor>
    );
};
