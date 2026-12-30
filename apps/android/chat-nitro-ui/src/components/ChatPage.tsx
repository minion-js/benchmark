import { View } from 'nitro-ui-renderer';
import { useEffect, useState } from 'react';

import { chats, loadMessages, type Message } from '../utils/data.ts';
import { useTheme } from '../utils/theme.ts';
import { Conversation } from './Conversation.tsx';

export const ChatPage = ({ chatId, onBack }: { chatId: number; onBack: () => void }) => {
    const { colors } = useTheme();
    const [messages, setMessages] = useState<Message[]>();

    useEffect(() => {
        void loadMessages(chatId).then(setMessages);
    }, [chatId]);

    if (!messages) return <View layout={{ flex: 1 }} style={{ background: colors.canvas }} />;

    return (
        <Conversation
            chat={chats.find(({ id }) => id === chatId)!}
            initialMessages={messages}
            onBack={onBack}
        />
    );
};
