import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { Chat, Message } from '../types';
import { loadMessages, nameOf } from '../utils/data';
import { useEscape } from '../utils/escape';
import { listenToStream } from '../utils/stream';
import { stopVoice } from '../utils/voicePlayer';
import { Composer } from './Composer';
import { MessageList, type MessageListHandle } from './MessageList';
import { RemoteImage } from './RemoteImage';
import { filterMessages, SearchResults } from './SearchResults';

const STREAM_CHAT = 1;
const SENT_AFTER_SECONDS = 60;

const SearchField = ({
    count,
    query,
    onQuery,
    onClose,
}: {
    count: number;
    query: string;
    onQuery: (query: string) => void;
    onClose: () => void;
}) => {
    useEscape(onClose);

    return (
        <>
            <input
                autoFocus
                className="search"
                placeholder="Search"
                spellCheck={false}
                value={query}
                onChange={(event) => onQuery(event.target.value)}
            />
            {query && (
                <span className="small muted">{`${count} ${count === 1 ? 'result' : 'results'}`}</span>
            )}
            <button type="button" className="icon" aria-label="Close search" onClick={onClose}>
                <X size={20} />
            </button>
        </>
    );
};

export const Conversation = ({ chat, isCovered }: { chat: Chat; isCovered: boolean }) => {
    const [messages, setMessages] = useState<Message[] | null>(null);
    const [typing, setTyping] = useState<number | null>(null);
    const [query, setQuery] = useState<string | null>(null);
    const list = useRef<MessageListHandle>(null);
    const results = useMemo(() => filterMessages(messages ?? [], query ?? ''), [messages, query]);
    const isSearching = query !== null;

    useEffect(() => {
        let isLeft = false;
        loadMessages(chat.id).then((loaded) => !isLeft && setMessages(loaded));

        return () => {
            isLeft = true;
            stopVoice();
        };
    }, [chat.id]);

    useEffect(() => {
        if (chat.id !== STREAM_CHAT || !messages) return;

        return listenToStream((event) => {
            if (event.type === 'typing') return setTyping(event.author);

            setMessages((current) => [...current!, event.message]);
        });
    }, [chat.id, !messages]);

    const send = (text: string) => {
        const last = messages!.at(-1)!;
        list.current!.followNext();
        setMessages([
            ...messages!,
            {
                id: last.id + 1,
                author: 0,
                time: last.time + SENT_AFTER_SECONDS,
                kind: 'text',
                text,
            },
        ]);
    };
    const closeSearch = () => setQuery(null);
    const openResult = (index: number) => {
        closeSearch();
        list.current!.showMessage(index);
    };

    return (
        <section className="conversation">
            <header className="header">
                {isSearching ? (
                    <SearchField
                        count={results.length}
                        query={query}
                        onQuery={setQuery}
                        onClose={closeSearch}
                    />
                ) : (
                    <>
                        <RemoteImage className="round" file={chat.avatar} width={32} height={32} />
                        <h2 className="title ellipsis">{chat.title}</h2>
                        <button
                            type="button"
                            className="icon"
                            aria-label="Search"
                            onClick={() => setQuery('')}
                        >
                            <Search size={20} />
                        </button>
                    </>
                )}
            </header>
            <div className="messages">
                {messages && (
                    <MessageList
                        ref={list}
                        messages={messages}
                        isGroup={chat.isGroup}
                        isCovered={isCovered || isSearching}
                    />
                )}
                {isSearching && (
                    <SearchResults
                        // a new query starts at its newest result
                        key={query}
                        messages={messages ?? []}
                        results={results}
                        query={query}
                        onOpen={openResult}
                    />
                )}
            </div>
            {typing && (
                <div className="typing small muted">
                    {`${nameOf(typing)} is typing`}
                    <span className="typing__dots">
                        <i />
                        <i />
                        <i />
                    </span>
                </div>
            )}
            <Composer onSend={send} />
        </section>
    );
};
