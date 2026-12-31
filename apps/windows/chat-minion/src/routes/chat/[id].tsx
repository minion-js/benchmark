import { usePage } from 'minion-js/react/router';

import { Conversation } from '../../components/Conversation.tsx';

const ChatRoute = () => {
    const { params } = usePage();

    return <Conversation chatId={Number(params.id)} />;
};

export default ChatRoute;
