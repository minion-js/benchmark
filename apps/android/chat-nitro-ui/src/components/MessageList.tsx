import {
    Image,
    List,
    ListDataSource,
    type ListItem,
    type ScrollEvent,
    useViewSize,
    View,
    type ViewRef,
} from 'nitro-ui-renderer';
import {
    memo,
    type RefObject,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import arrowDown from '../assets/arrow-down.svg';
import { useConversation } from '../utils/conversation.ts';
import type { Message } from '../utils/data.ts';
import { MESSAGE_DURATION } from '../utils/motion.ts';
import { platform } from '../utils/platform.ts';
import { useTheme } from '../utils/theme.ts';
import { AppText } from './AppText.tsx';
import { MessageRow, type MessageRowProps } from './MessageRow.tsx';
import { Touchable } from './Touchable.tsx';

const ESTIMATED_ROW_HEIGHT = 90;
const END_DISTANCE = 80;
const MAX_ANIMATED_DISTANCE = 1000;
// the keyboard is closed by then, so a message that was jumped to stays in the centre
const ANCHOR_DURATION = 400;
const CONTENT_PADDING = { bottom: 12 };

type Items = { message: MessageRowProps };
type Anchor = { type: 'message'; key: string; alignment: number };

const renderers = {
    message: ({ item }: { item: ListItem<Items> }) => <MessageRow key={item.key} {...item.data} />,
};

const getAnchor = (message: Message, alignment: number): Anchor => ({
    type: 'message',
    key: String(message.id),
    alignment,
});

const createItems = (messages: Message[], start: number): ListItem<Items>[] => {
    const byId = new Map(messages.map((message) => [message.id, message]));

    return messages.slice(start).map((message, index) => ({
        type: 'message',
        key: String(message.id),
        data: {
            message,
            previous: messages[start + index - 1],
            quoted: message.kind === 'reply' ? byId.get(message.replyTo) : undefined,
        },
    }));
};

type MessageListProps = {
    messages: Message[];
    area: RefObject<ViewRef | null>;
    // a new object scrolls to this message and centres it
    target: { id: number } | undefined;
    onMove: () => void;
};

export const MessageList = memo(({ messages, area, target, onMove }: MessageListProps) => {
    const { colors } = useTheme();
    const { enteringIds, expandedVideoId } = useConversation();
    const { ref: sizeRef, size } = useViewSize();
    const [anchor, setAnchor] = useState<Anchor | undefined>(() => getAnchor(messages.at(-1)!, 1));
    const [unseenCount, setUnseenCount] = useState(0);
    const [items] = useState(() => createItems(messages, 0));
    const [dataSource] = useState(() => {
        const source = new ListDataSource<Items>({
            isContentEqualByType: { message: (first, second) => first.data === second.data },
        });

        source.replaceData(items);

        return source;
    });
    const isAtEnd = useRef(true);
    const appendedAt = useRef(-Infinity);
    const offset = useRef(0);
    const height = useRef<number>(undefined);
    const isExpanded = expandedVideoId !== undefined;

    useLayoutEffect(() => {
        const start = items.length;
        const last = messages.at(-1)!;

        if (messages.length === start) return;

        if (last.id < 0) isAtEnd.current = true;

        if (isAtEnd.current && !isExpanded) enteringIds.add(last.id);

        items.push(...createItems(messages, start));
        dataSource.replaceData(items);

        if (!isAtEnd.current) {
            setUnseenCount((count) => count + messages.length - start);

            return;
        }

        if (isExpanded) return;

        if (platform.getEndDistance(area.current!) > MAX_ANIMATED_DISTANCE) {
            setAnchor(getAnchor(last, 1));

            return;
        }

        appendedAt.current = performance.now();
        setAnchor(undefined);
        platform.scrollListToEnd(area.current!, MESSAGE_DURATION);
    }, [messages, items, dataSource, area, enteringIds, isExpanded]);

    useEffect(() => {
        if (!isExpanded && isAtEnd.current) platform.scrollListToEnd(area.current!, 0);
    }, [isExpanded, area]);

    // a chat that fits on the screen never scrolls, its video plays too
    useEffect(() => onMove(), [messages, onMove]);

    useEffect(() => {
        if (!target) return;

        isAtEnd.current = false;
        setAnchor({ type: 'message', key: String(target.id), alignment: 0.5 });
    }, [target]);

    useEffect(() => {
        if (!anchor) return;

        const timer = setTimeout(() => setAnchor(undefined), ANCHOR_DURATION);

        return () => clearTimeout(timer);
    }, [anchor]);

    useLayoutEffect(() => {
        const change = (height.current ?? size?.height ?? 0) - (size?.height ?? 0);

        height.current = size?.height;

        if (!change || anchor) return;

        if (isAtEnd.current) platform.scrollListToEnd(area.current!, 0);
        else platform.scrollListBy(area.current!, change);
    }, [size?.height, area, anchor]);

    const handleScroll = useCallback(
        ({ contentOffset: { y } }: ScrollEvent) => {
            const isNearEnd = platform.getEndDistance(area.current!) <= END_DISTANCE;
            const isEntering = performance.now() - appendedAt.current < MESSAGE_DURATION;

            // only the reader scrolls up, the way to the end always leads down
            if (isNearEnd) isAtEnd.current = true;
            else if (y < offset.current && !isEntering) isAtEnd.current = false;

            if (isNearEnd) setUnseenCount(0);

            offset.current = y;
            onMove();
        },
        [area, onMove],
    );

    return (
        <View
            ref={sizeRef}
            layout={{ flex: 1, overflow: 'hidden' }}
            style={{ background: colors.canvas }}
        >
            <View ref={area} layout={{ flex: 1 }}>
                <List
                    dataSource={dataSource}
                    renderers={renderers}
                    anchorItem={anchor}
                    contentPadding={CONTENT_PADDING}
                    estimatedItemSize={ESTIMATED_ROW_HEIGHT}
                    onScroll={handleScroll}
                    layout={{ flex: 1 }}
                />
            </View>
            {unseenCount > 0 && (
                <Touchable
                    onPress={() => {
                        isAtEnd.current = true;
                        setAnchor(getAnchor(messages.at(-1)!, 1));
                    }}
                    layout={{
                        position: 'absolute',
                        right: 16,
                        bottom: 16,
                        width: 40,
                        height: 40,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                    style={{ cornerRadius: 20, background: colors.background }}
                >
                    <Image
                        image={arrowDown}
                        layout={{ width: 16, height: 16 }}
                        style={{ tintColor: colors.muted }}
                    />
                    <AppText variant='small' text={String(unseenCount)} color={colors.accent} />
                </Touchable>
            )}
        </View>
    );
});
