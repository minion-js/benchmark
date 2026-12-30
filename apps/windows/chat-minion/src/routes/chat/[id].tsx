import { usePage } from 'minion-js/react/router';

import { ChatPage } from '../../components/ChatPage.tsx';

const ChatRoute = () => {
    const { params } = usePage();

    return <ChatPage chatId={Number(params.id)} />;
};

export default ChatRoute;
