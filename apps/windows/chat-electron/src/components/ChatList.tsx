import { useVirtualizer } from '@tanstack/react-virtual';
import { Settings as SettingsIcon } from 'lucide-react';
import { memo, useRef } from 'react';

import type { Chat } from '../types';
import { formatTime } from '../utils/time';
import { RemoteImage } from './RemoteImage';

const ROW_HEIGHT = 72;
const OVERSCAN = 9;

type Props = {
    chats: Chat[];
    openId: number | null;
    readIds: ReadonlySet<number>;
    onOpen: (id: number) => void;
    onSettings: () => void;
};

type RowProps = {
    chat: Chat;
    top: number;
    unread: number;
    isSelected: boolean;
    onOpen: (id: number) => void;
};

const ChatRow = memo(({ chat, top, unread, isSelected, onOpen }: RowProps) => (
    <button
        type="button"
        className={isSelected ? 'chat chat--selected' : 'chat'}
        style={{ top }}
        onClick={() => onOpen(chat.id)}
    >
        <RemoteImage className="round" file={chat.avatar} width={48} height={48} />
        <span className="chat__text">
            <span className="chat__line">
                <span className="name ellipsis">{chat.title}</span>
                <time className="small muted">{formatTime(chat.time)}</time>
            </span>
            <span className="chat__line">
                <span className="muted ellipsis">{chat.preview}</span>
                {unread > 0 && <span className="badge small">{unread}</span>}
            </span>
        </span>
    </button>
));

export const ChatList = ({ chats, openId, readIds, onOpen, onSettings }: Props) => {
    const scroller = useRef<HTMLDivElement>(null);
    const virtualizer = useVirtualizer({
        count: chats.length,
        getScrollElement: () => scroller.current,
        estimateSize: () => ROW_HEIGHT,
        overscan: OVERSCAN,
    });

    return (
        <aside className="sidebar">
            <header className="header">
                <h1 className="title ellipsis">Chats</h1>
                <button type="button" className="icon" aria-label="Settings" onClick={onSettings}>
                    <SettingsIcon size={20} />
                </button>
            </header>
            <div ref={scroller} className="scroller">
                <div className="track" style={{ height: virtualizer.getTotalSize() }}>
                    {virtualizer.getVirtualItems().map(({ index, start }) => {
                        const chat = chats[index];

                        return (
                            <ChatRow
                                key={chat.id}
                                chat={chat}
                                top={start}
                                unread={readIds.has(chat.id) ? 0 : chat.unread}
                                isSelected={chat.id === openId}
                                onOpen={onOpen}
                            />
                        );
                    })}
                </div>
            </div>
        </aside>
    );
};
