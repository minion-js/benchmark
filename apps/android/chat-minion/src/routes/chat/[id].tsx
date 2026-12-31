import { useMinionApp } from 'minion-js';

import { Conversation } from '../../../../../windows/chat-minion/src/components/Conversation.tsx';

const ChatRoute = () => {
    const { page, router } = useMinionApp();

    return <Conversation chatId={Number(page.params.id)} onBack={() => router.back()} />;
};

export default ChatRoute;
