import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Conversation } from '../components/Conversation';
import type { PageProps } from '../navigation';
import { chats, loadMessages, type Message } from '../utils/data';
import { useTheme } from '../utils/theme';

export const ChatPage = ({ navigation, route }: PageProps<'Chat'>) => {
    const { colors } = useTheme();
    const { id } = route.params;
    const [messages, setMessages] = useState<Message[]>();

    useEffect(() => {
        void loadMessages(id).then(setMessages);
    }, [id]);

    if (!messages) return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;

    return (
        <Conversation
            chat={chats.find((chat) => chat.id === id)!}
            initialMessages={messages}
            onBack={navigation.goBack}
        />
    );
};
