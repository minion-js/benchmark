import {
    Anchor,
    Iconify,
    Pressable,
    ScrollView,
    useAnchor,
    View,
    VirtualizedList,
} from 'minion-js';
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

type MessageListProps = {
    messages: Message[];
    group: boolean;
    voice: VoicePlayer;
    mounted: Map<number, MountedMessage>;
    covered: boolean;
    // a new object scrolls to this message and centres it
    target: { id: number } | undefined;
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
    const area = useAnchor();
    const [scrollTo, setScrollTo] = useState<ComponentProps<typeof ScrollView>['scrollTo']>({
        offset: END,
        duration: 0,
    });
    const [unseenCount, setUnseenCount] = useState(0);
    const [retainedId, setRetainedId] = useState<number>();
    const [videoPositions] = useState(() => new Map<number, number>());
    const { playingId, handleMove, expand, collapse } = useVisibleVideo(area, mounted);
    const isAtEnd = useRef(true);
    const appendedAt = useRef(-Infinity);
    const offset = useRef(0);
    const heights = useRef({ area: 0, content: 0 });
    const initialCount = useRef(messages.length);
    // sent messages have ids below 0, the server does not know them
    const messageCount = useRef(messages.length);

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
        if (!target) return;

        let frame = 0;

        isAtEnd.current = false;
        setRetainedId(target.id);

        // rows get their real heights when they are built, so the place settles in a few steps
        const approach = () => {
            const row = mounted.get(target.id)?.anchor.measureInWindow();
            const areaRect = area.measureInWindow()!;

            if (!row) {
                frame = requestAnimationFrame(approach);

                return;
            }

            const distance = row.y + row.height / 2 - (areaRect.y + areaRect.height / 2);
            const maximum = heights.current.content - heights.current.area;
            const next = Math.min(maximum, Math.max(0, offset.current + distance));

            if (Math.abs(next - offset.current) < 1) {
                setRetainedId(undefined);

                return;
            }

            setScrollTo({ offset: next, duration: 0 });
            frame = requestAnimationFrame(approach);
        };

        frame = requestAnimationFrame(approach);

        return () => cancelAnimationFrame(frame);
    }, [target, mounted, area]);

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

        if (isAtEnd.current) scrollToEnd();
        else setScrollTo({ offset: Math.max(0, offset.current + change), duration: 0 });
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
                    voice={voice}
                    mounted={mounted}
                    actions={actions}
                />
            );
        },
        [messages, group, playingId, voice, mounted, actions],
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
                onLayout={({ nativeEvent }) => handleAreaLayout(nativeEvent.layout.height)}
                style={{ flex: 1 }}
            >
                <View
                    onLayout={({ nativeEvent }) => handleContentLayout(nativeEvent.layout.height)}
                    style={{ paddingBottom: 12 }}
                >
                    <VirtualizedList
                        itemKeys={itemKeys}
                        estimatedRowHeight={ESTIMATED_ROW_HEIGHT}
                        retainedItemKey={retainedId}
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
                        right: 16,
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
