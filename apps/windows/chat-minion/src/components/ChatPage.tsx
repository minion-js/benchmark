import { View } from 'minion-js';
import { useEffect, useState } from 'react';

import { chats, loadMessages, type Message } from '../utils/data.ts';
import { useTheme } from '../utils/theme.ts';
import { Conversation } from './Conversation.tsx';

export const ChatPage = ({ chatId, onBack }: { chatId: number; onBack?: () => void }) => {
    const { colors } = useTheme();
    const [messages, setMessages] = useState<Message[]>();

    useEffect(() => {
        void loadMessages(chatId).then(setMessages);
    }, [chatId]);

    if (!messages) return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;

    return (
        <Conversation
            chat={chats.find(({ id }) => id === chatId)!}
            initialMessages={messages}
            onBack={onBack}
        />
    );
};
