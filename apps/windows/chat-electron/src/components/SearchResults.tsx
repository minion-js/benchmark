import { useVirtualizer } from '@tanstack/react-virtual';
import { memo, type ReactNode, useRef } from 'react';

import type { Message } from '../types';
import { nameOf, textOf } from '../utils/data';
import { formatDate } from '../utils/time';

const ROW_HEIGHT = 64;
const OVERSCAN = 8;
const CONTEXT_LENGTH = 20;

export const filterMessages = (messages: Message[], query: string) => {
    const results: number[] = [];

    if (!query) return results;

    const lowerQuery = query.toLowerCase();

    for (let i = messages.length - 1; i >= 0; i--) {
        if (textOf(messages[i]).toLowerCase().includes(lowerQuery)) results.push(i);
    }

    return results;
};

const highlight = (text: string, query: string) => {
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const first = lowerText.indexOf(lowerQuery);
    const isCut = first > CONTEXT_LENGTH;
    let position = 0;

    if (isCut) {
        const space = text.indexOf(' ', first - CONTEXT_LENGTH - 1);
        position = space === -1 || space > first ? first : space + 1;
    }

    const parts: ReactNode[] = isCut ? ['…'] : [];
    let match = first;

    while (match !== -1) {
        parts.push(
            text.slice(position, match),
            <mark key={match}>{text.slice(match, match + query.length)}</mark>,
        );
        position = match + query.length;
        match = lowerText.indexOf(lowerQuery, position);
    }

    return [...parts, text.slice(position)];
};

type RowProps = {
    message: Message;
    index: number;
    top: number;
    query: string;
    onOpen: (index: number) => void;
};

const ResultRow = memo(({ message, index, top, query, onOpen }: RowProps) => (
    <button type="button" className="result" style={{ top }} onClick={() => onOpen(index)}>
        <span className="result__line">
            <span className="name ellipsis">{nameOf(message.author)}</span>
            <time className="small muted">{formatDate(message.time)}</time>
        </span>
        <span className="result__text ellipsis">{highlight(textOf(message), query)}</span>
    </button>
));

type Props = {
    messages: Message[];
    results: number[];
    query: string;
    onOpen: (index: number) => void;
};

export const SearchResults = ({ messages, results, query, onOpen }: Props) => {
    const scroller = useRef<HTMLDivElement>(null);
    const virtualizer = useVirtualizer({
        count: results.length,
        getScrollElement: () => scroller.current,
        estimateSize: () => ROW_HEIGHT,
        overscan: OVERSCAN,
    });

    return (
        <div ref={scroller} className="scroller results">
            <div className="track" style={{ height: virtualizer.getTotalSize() }}>
                {virtualizer.getVirtualItems().map(({ index, start }) => (
                    <ResultRow
                        key={results[index]}
                        message={messages[results[index]]}
                        index={results[index]}
                        top={start}
                        query={query}
                        onOpen={onOpen}
                    />
                ))}
            </div>
        </div>
    );
};
