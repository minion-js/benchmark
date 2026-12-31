import { usePage, useRouter } from 'minion-js/react/router';

import { Conversation } from '../../../../../windows/chat-minion/src/components/Conversation.tsx';

const ChatRoute = () => {
    const router = useRouter();
    const { params } = usePage();

    return <Conversation chatId={Number(params.id)} onBack={() => router.back()} />;
};

export default ChatRoute;
