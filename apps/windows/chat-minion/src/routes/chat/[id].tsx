import { useMinionApp } from 'minion-js';

import { Conversation } from '../../components/Conversation.tsx';

const ChatRoute = () => {
    const { page } = useMinionApp();

    return <Conversation chatId={Number(page.params.id)} />;
};

export default ChatRoute;
