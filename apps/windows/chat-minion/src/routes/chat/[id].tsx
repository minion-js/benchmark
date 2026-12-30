import { View } from 'minion-js';
import { usePage } from 'minion-js/react/router';
import { useEffect, useState } from 'react';

import { Conversation } from '../../components/Conversation.tsx';
import { chats, loadMessages, type Message } from '../../utils/data.ts';
import { useTheme } from '../../utils/theme.ts';

const ChatPage = () => {
    const { colors } = useTheme();
    const { params } = usePage();
    const [messages, setMessages] = useState<Message[]>();
    const chatId = Number(params.id);

    useEffect(() => {
        void loadMessages(chatId).then(setMessages);
    }, [chatId]);

    if (!messages) return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;

    return (
        <Conversation chat={chats.find(({ id }) => id === chatId)!} initialMessages={messages} />
    );
};

export default ChatPage;
