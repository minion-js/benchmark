import { useCallback, useState } from 'react';

import type { Chat, Theme } from '../types';
import { ChatList } from './ChatList';
import { Conversation } from './Conversation';
import { Settings } from './Settings';

export const App = ({ chats }: { chats: Chat[] }) => {
    const [openId, setOpenId] = useState<number | null>(null);
    const [readIds, setReadIds] = useState<ReadonlySet<number>>(new Set());
    const [settings, setSettings] = useState<'closed' | 'open' | 'closing'>('closed');
    const [theme, setTheme] = useState<Theme>('light');
    const chat = chats.find(({ id }) => id === openId);

    const closeSettings = () => setSettings('closing');
    const openChat = useCallback((id: number) => {
        setOpenId(id);
        setReadIds((ids) => (ids.has(id) ? ids : new Set(ids).add(id)));
        setSettings((state) => (state === 'open' ? 'closing' : state));
    }, []);
    const changeTheme = (next: Theme) => {
        document.documentElement.dataset.theme = next;
        window.desktop.setTheme(next);
        setTheme(next);
    };

    return (
        <>
            <ChatList
                chats={chats}
                openId={openId}
                readIds={readIds}
                onOpen={openChat}
                onSettings={() => (settings === 'open' ? closeSettings() : setSettings('open'))}
            />
            <main className="pane">
                {chat ? (
                    <Conversation key={chat.id} chat={chat} isCovered={settings !== 'closed'} />
                ) : (
                    <div className="empty">Select a chat</div>
                )}
                {settings !== 'closed' && (
                    <Settings
                        theme={theme}
                        isClosing={settings === 'closing'}
                        onTheme={changeTheme}
                        onClose={closeSettings}
                        onClosed={() => setSettings('closed')}
                    />
                )}
            </main>
        </>
    );
};
