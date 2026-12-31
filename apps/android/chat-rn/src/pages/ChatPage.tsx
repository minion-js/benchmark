import { Conversation } from '../components/Conversation';
import type { PageProps } from '../navigation';
import { chats } from '../utils/data';

export const ChatPage = ({ navigation, route }: PageProps<'Chat'>) => (
    <Conversation
        chat={chats.find(({ id }) => id === route.params.id)!}
        onBack={navigation.goBack}
    />
);
