import { FlashList, type FlashListRef } from '@shopify/flash-list';
import {
    createContext,
    type Ref,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import {
    type NativeScrollEvent,
    type NativeSyntheticEvent,
    Pressable,
    type ScrollViewProps,
    View,
} from 'react-native';
import {
    KeyboardChatScrollView,
    type KeyboardChatScrollViewRef,
    KeyboardStickyView,
    useReanimatedKeyboardAnimation,
} from 'react-native-keyboard-controller';
import type Animated from 'react-native-reanimated';
import {
    type AnimatedRef,
    cancelAnimation,
    scrollTo,
    useAnimatedReaction,
    useAnimatedRef,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Message } from '../utils/data';
import { EASING, MESSAGE_DURATION } from '../utils/motion';
import { useTheme } from '../utils/theme';
import { useVisibleVideo } from '../utils/useVisibleVideo';
import type { VoicePlayer } from '../utils/useVoicePlayer';
import { AppText } from './AppText';
import { Icon } from './Icon';
import type { MessageActions } from './MessageContent';
import type { MenuTarget } from './MessageMenu';
import { MessageRow } from './MessageRow';

const END_DISTANCE = 80;
const BUTTON_MARGIN = 16;

type ScrollSettings = {
    scroller: AnimatedRef<Animated.ScrollView>;
    keyboardOffset: number;
    isFrozen: boolean;
};

const ScrollContext = createContext<ScrollSettings | undefined>(undefined);

type ListScrollProps = ScrollViewProps & { ref?: Ref<KeyboardChatScrollViewRef> };

// moves the messages with the keyboard, in step with the system animation
const ListScroll = ({ ref, ...props }: ListScrollProps) => {
    const { scroller, keyboardOffset, isFrozen } = useContext(ScrollContext)!;

    const setRefs = useCallback(
        (view: KeyboardChatScrollViewRef | null) => {
            scroller(view as Parameters<typeof scroller>[0]);

            if (typeof ref === 'function') ref(view);
            else if (ref) ref.current = view;
        },
        [ref, scroller],
    );

    return (
        <KeyboardChatScrollView
            {...props}
            ref={setRefs}
            offset={keyboardOffset}
            freeze={isFrozen}
        />
    );
};

type MessageListProps = {
    messages: Message[];
    isGroup: boolean;
    voice: VoicePlayer;
    // the keyboard belongs to the search and leaves the messages where they are
    isFrozen: boolean;
    // a new object jumps to this message and centres it
    target: { id: number } | undefined;
    onQuotePress: (id: number) => void;
    onPhotoPress: (id: number) => void;
    onVideoExpandedChange: (isExpanded: boolean) => void;
    onLongPress: (target: MenuTarget) => void;
};

export const MessageList = ({
    messages,
    isGroup,
    voice,
    isFrozen,
    target,
    onQuotePress,
    onPhotoPress,
    onVideoExpandedChange,
    onLongPress,
}: MessageListProps) => {
    const { colors } = useTheme();
    const { bottom: keyboardOffset } = useSafeAreaInsets();
    const list = useRef<FlashListRef<Message>>(null);
    const scroller = useAnimatedRef<Animated.ScrollView>();
    const { height: keyboardHeight } = useReanimatedKeyboardAnimation();
    const scrollPosition = useSharedValue(0);
    const [unseenCount, setUnseenCount] = useState(0);
    const [videoPositions] = useState(() => new Map<number, number>());
    const [enteredAt] = useState(() => new Map<number, number>());
    const [initialCount] = useState(messages.length);
    const isAtEnd = useRef(true);
    const isMoving = useRef(false);
    const appendedAt = useRef(-Infinity);
    const offset = useRef(0);
    const heights = useRef({ area: 0, content: 0 });
    const knownMessages = useRef(messages);

    const getCoveredHeight = useCallback(
        // the shared height counts upwards from the bottom of the screen
        () => Math.max(0, -keyboardHeight.value - keyboardOffset),
        [keyboardHeight, keyboardOffset],
    );
    const getAreaHeight = useCallback(
        () => heights.current.area - getCoveredHeight(),
        [getCoveredHeight],
    );
    const { playingId, handleMove, expand, collapse } = useVisibleVideo({
        list,
        messages,
        getAreaHeight,
    });

    const settings = useMemo(
        () => ({ scroller, keyboardOffset, isFrozen }),
        [scroller, keyboardOffset, isFrozen],
    );

    const actions = useMemo<MessageActions>(
        () => ({
            videoPositions,
            onQuotePress,
            onPhotoPress,
            onVideoExpand: (id) => {
                expand(id);
                onVideoExpandedChange(true);
            },
            onVideoCollapse: () => {
                collapse();
                onVideoExpandedChange(false);
            },
        }),
        [videoPositions, onQuotePress, onPhotoPress, onVideoExpandedChange, expand, collapse],
    );

    useAnimatedReaction(
        () => scrollPosition.value,
        (position, previous) => {
            if (previous !== null) scrollTo(scroller, 0, position, false);
        },
    );

    useLayoutEffect(() => {
        const added = messages.slice(knownMessages.current.length);

        knownMessages.current = messages;

        if (!added.length) return;

        // sent messages have ids below 0, the server does not know them
        if (added.some(({ id }) => id < 0)) isAtEnd.current = true;

        if (isAtEnd.current) appendedAt.current = Date.now();
        else setUnseenCount((count) => count + added.length);
    }, [messages]);

    useEffect(() => {
        if (!target) return;

        isAtEnd.current = false;
        void list.current?.scrollToIndex({
            index: knownMessages.current.findIndex(({ id }) => id === target.id),
            viewPosition: 0.5,
            animated: false,
        });
    }, [target]);

    // the rows are built before the effect above and also a little later
    const noteEntrance = (id: number, index: number) => {
        const isArriving =
            index >= knownMessages.current.length ||
            Date.now() - appendedAt.current < MESSAGE_DURATION;

        if (index < initialCount || enteredAt.has(id) || !isArriving) return;
        if (isAtEnd.current || id < 0) enteredAt.set(id, Date.now());
    };

    const stopMoving = () => {
        cancelAnimation(scrollPosition);
        isMoving.current = false;
    };

    const scrollToEnd = () => {
        const end = Math.max(0, heights.current.content - getAreaHeight());

        if (Date.now() - appendedAt.current < MESSAGE_DURATION) {
            if (!isMoving.current) scrollPosition.value = offset.current;

            isMoving.current = true;
            scrollPosition.value = withTiming(end, { duration: MESSAGE_DURATION, easing: EASING });
        } else {
            stopMoving();
            list.current?.scrollToEnd({ animated: false });
        }
    };

    const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { y } = nativeEvent.contentOffset;
        const isNearEnd = heights.current.content - getAreaHeight() - y <= END_DISTANCE;

        // only the reader scrolls up, the way to the end always leads down
        if (isNearEnd) isAtEnd.current = true;
        else if (y < offset.current) isAtEnd.current = false;

        if (isNearEnd) setUnseenCount(0);

        offset.current = y;
        handleMove();
    };

    const handleAreaLayout = (height: number) => {
        const change = heights.current.area - height;
        const isFirst = !heights.current.area;

        heights.current.area = height;

        if (isFirst) return;

        if (isAtEnd.current) scrollToEnd();
        else list.current?.scrollToOffset({ offset: offset.current + change, animated: false });
    };

    const handleContentSize = (_width: number, height: number) => {
        heights.current.content = height;

        if (isAtEnd.current) scrollToEnd();

        handleMove();
    };

    return (
        <ScrollContext.Provider value={settings}>
            <View
                onLayout={({ nativeEvent }) => handleAreaLayout(nativeEvent.layout.height)}
                style={{ flex: 1, overflow: 'hidden', backgroundColor: colors.canvas }}
            >
                <FlashList
                    ref={list}
                    data={messages}
                    extraData={{ playingId, voice }}
                    keyExtractor={({ id }) => String(id)}
                    getItemType={({ kind, author }) => `${kind}${author === 0}`}
                    keyboardShouldPersistTaps='handled'
                    maintainVisibleContentPosition={{ startRenderingFromBottom: true }}
                    renderScrollComponent={ListScroll}
                    onScroll={handleScroll}
                    onScrollBeginDrag={stopMoving}
                    onContentSizeChange={handleContentSize}
                    contentContainerStyle={{ paddingBottom: 12 }}
                    renderItem={({ item, index }) => {
                        noteEntrance(item.id, index);

                        return (
                            <MessageRow
                                message={item}
                                previous={messages[index - 1]}
                                quoted={
                                    item.kind === 'reply'
                                        ? messages.findLast(({ id }) => id === item.replyTo)
                                        : undefined
                                }
                                isGroup={isGroup}
                                enteredAt={enteredAt.get(item.id)}
                                isPlaying={item.id === playingId}
                                voice={voice}
                                actions={actions}
                                onLongPress={onLongPress}
                            />
                        );
                    }}
                />
                {unseenCount > 0 && (
                    <KeyboardStickyView
                        offset={{ opened: keyboardOffset }}
                        style={{
                            position: 'absolute',
                            right: BUTTON_MARGIN,
                            bottom: BUTTON_MARGIN,
                        }}
                    >
                        <Pressable
                            accessibilityRole='button'
                            accessibilityLabel='Newest messages'
                            onPress={() => {
                                isAtEnd.current = true;
                                list.current?.scrollToEnd({ animated: false });
                            }}
                            style={{
                                width: 40,
                                height: 40,
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: 20,
                                backgroundColor: colors.background,
                            }}
                        >
                            <Icon name='down' size={16} color={colors.muted} />
                            <AppText variant='small' style={{ color: colors.accent }}>
                                {unseenCount}
                            </AppText>
                        </Pressable>
                    </KeyboardStickyView>
                )}
            </View>
        </ScrollContext.Provider>
    );
};
