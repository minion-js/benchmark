import { type Range, useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown } from 'lucide-react';
import {
    type Ref,
    useCallback,
    useEffect,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { createPortal, flushSync } from 'react-dom';

import type { Message, PhotoMessage } from '../types';
import { describeMessage, estimateHeight, FULL_WIDTH } from '../utils/messageLayout';
import { CURVE } from '../utils/motion';
import { createVideoPlayback } from '../utils/videoPlayback';
import { MessageMenu, type MenuTarget } from './MessageMenu';
import { MessageRow } from './messages/MessageRow';
import { type ListActions, ListContext } from './messages/listContext';
import { PhotoViewer } from './PhotoViewer';

const NEAR_END = 80;
const END_PADDING = 12;
const ENTER_MS = 180;
const ENTER_OFFSET = 12;

export type MessageListHandle = {
    followNext: () => void;
    showMessage: (index: number) => void;
};

type Props = {
    ref: Ref<MessageListHandle>;
    messages: Message[];
    isGroup: boolean;
    isCovered: boolean;
};

const isPhoto = (message: Message) => message.kind === 'photo';

export const MessageList = ({ ref, messages, isGroup, isCovered }: Props) => {
    const scroller = useRef<HTMLDivElement>(null);
    const track = useRef<HTMLDivElement>(null);
    const listWidth = useRef(FULL_WIDTH);
    const heights = useRef<number[]>([]);
    const isNearEnd = useRef(true);
    const mustFollow = useRef(false);
    const bottom = useRef(0);
    const previous = useRef({ count: messages.length, size: 0 });
    const [newCount, setNewCount] = useState(0);
    const [menu, setMenu] = useState<MenuTarget | null>(null);
    const [viewer, setViewer] = useState<{ index: number; source: HTMLElement } | null>(null);
    const [fullScreenIndex, setFullScreenIndex] = useState<number | null>(null);
    const [playback] = useState(() => createVideoPlayback(() => scroller.current!));

    const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
        count: messages.length,
        getScrollElement: () => scroller.current,
        estimateSize: (index) =>
            (heights.current[index] ??= estimateHeight(messages, index, {
                isGroup,
                listWidth: listWidth.current,
            })),
        // one viewport on each side, in pixels because the heights differ a lot
        rangeExtractor: useCallback(
            ({ startIndex, endIndex, count }: Range) => {
                const items = virtualizer.measurementsCache;
                const { clientHeight } = scroller.current!;
                const start = items[startIndex].start - clientHeight;
                const end = items[endIndex].end + clientHeight;
                let first = startIndex;
                let last = endIndex;

                while (first > 0 && items[first - 1].start >= start) first--;
                while (last < count - 1 && items[last + 1].end <= end) last++;

                const indexes = Array.from({ length: last - first + 1 }, (_, i) => first + i);

                // the row of a full-screen video has to stay
                if (fullScreenIndex !== null && !indexes.includes(fullScreenIndex)) {
                    indexes.push(fullScreenIndex);
                }

                return indexes;
            },
            [fullScreenIndex],
        ),
        paddingEnd: END_PADDING,
        initialOffset: Number.MAX_SAFE_INTEGER,
        anchorTo: 'end',
        followOnAppend: true,
        scrollEndThreshold: NEAR_END,
        directDomUpdates: true,
        directDomUpdatesMode: 'position',
    });

    const showMessage = useCallback(
        (index: number) => virtualizer.scrollToIndex(index, { align: 'center' }),
        [virtualizer],
    );

    useImperativeHandle(ref, () => ({
        followNext: () => {
            mustFollow.current = true;
        },
        showMessage,
    }));

    useLayoutEffect(() => {
        const { count, size } = previous.current;
        const nextSize = virtualizer.getTotalSize();
        previous.current = { count: messages.length, size: nextSize };

        if (messages.length === count) return;

        const wasNearEnd = isNearEnd.current;

        if (mustFollow.current && !wasNearEnd) virtualizer.scrollToEnd();
        if (!wasNearEnd && !mustFollow.current) {
            setNewCount((value) => value + messages.length - count);

            return;
        }

        mustFollow.current = false;

        if (!wasNearEnd) return;

        const grown = nextSize - size;
        const timing = { duration: ENTER_MS, easing: CURVE };

        // additive, because the next message can arrive during the animation
        track.current!.animate(
            { transform: [`translateY(${grown}px)`, 'translateY(0)'] },
            { ...timing, composite: 'add' },
        );
        track.current!.querySelector(`[data-index="${messages.length - 1}"]`)!.animate(
            {
                opacity: [0, 1],
                transform: [`translateY(${ENTER_OFFSET - grown}px)`, 'translateY(0)'],
            },
            timing,
        );
    }, [messages.length, virtualizer]);

    useLayoutEffect(() => {
        const element = scroller.current!;
        const handleScroll = () => {
            bottom.current = element.scrollTop + element.clientHeight;
            isNearEnd.current = virtualizer.isAtEnd();
            playback.handleMove();

            if (isNearEnd.current) setNewCount(0);
        };
        const handleResize = () => {
            const width = Math.min(element.clientWidth, FULL_WIDTH);

            if (width === listWidth.current) {
                element.scrollTop = bottom.current - element.clientHeight;
            } else {
                const anchor = virtualizer.getVirtualItemForOffset(bottom.current)!;
                const distance = bottom.current - anchor.start;
                listWidth.current = width;
                heights.current = [];
                flushSync(() => virtualizer.measure());

                if (isNearEnd.current) virtualizer.scrollToEnd();
                else {
                    const { start } = virtualizer.measurementsCache[anchor.index];
                    element.scrollTop = start + distance - element.clientHeight;
                }
            }

            bottom.current = element.scrollTop + element.clientHeight;
            playback.handleMove();
        };
        const observer = new ResizeObserver(handleResize);

        bottom.current = element.scrollTop + element.clientHeight;
        element.addEventListener('scroll', handleScroll, { passive: true });
        observer.observe(element);

        return () => {
            element.removeEventListener('scroll', handleScroll);
            observer.disconnect();
        };
    }, [playback, virtualizer]);

    useEffect(() => {
        const update = () => playback.setStopped(isCovered || document.hidden);
        update();
        document.addEventListener('visibilitychange', update);

        return () => document.removeEventListener('visibilitychange', update);
    }, [isCovered, playback]);

    const actions = useMemo(
        (): ListActions => ({
            playback,
            showMessage,
            openMenu: setMenu,
            openPhoto: (index, source) => setViewer({ index, source }),
            setFullScreenIndex,
        }),
        [playback, showMessage],
    );

    return (
        <ListContext value={actions}>
            <div ref={scroller} className="scroller scroller--messages">
                <div ref={virtualizer.containerRef} className="track track--clipped">
                    <div ref={track} className="track__content">
                        {virtualizer.getVirtualItems().map(({ index }) => {
                            const message = messages[index];

                            return (
                                <MessageRow
                                    key={index}
                                    ref={virtualizer.measureElement}
                                    index={index}
                                    message={message}
                                    isGroup={isGroup}
                                    original={
                                        message.kind === 'reply'
                                            ? messages[message.replyTo - 1]
                                            : undefined
                                    }
                                    {...describeMessage(messages, index, isGroup)}
                                />
                            );
                        })}
                    </div>
                </div>
            </div>
            {newCount > 0 && (
                <button
                    type="button"
                    className="new-messages"
                    aria-label={`${newCount} new messages`}
                    onClick={() => virtualizer.scrollToEnd()}
                >
                    <ArrowDown size={20} />
                    <span className="badge small">{newCount}</span>
                </button>
            )}
            {menu && <MessageMenu target={menu} onClosed={() => setMenu(null)} />}
            {viewer &&
                createPortal(
                    <PhotoViewer
                        photos={messages.filter(isPhoto) as PhotoMessage[]}
                        opened={messages[viewer.index] as PhotoMessage}
                        source={viewer.source}
                        onClosed={() => setViewer(null)}
                    />,
                    document.body,
                )}
        </ListContext>
    );
};
