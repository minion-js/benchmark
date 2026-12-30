import { usePage, useRouter } from 'minion-js/react/router';

import { ChatPage } from '../../../../../windows/chat-minion/src/components/ChatPage.tsx';

const ChatRoute = () => {
    const router = useRouter();
    const { params } = usePage();

    return <ChatPage chatId={Number(params.id)} onBack={() => router.back()} />;
};

export default ChatRoute;
