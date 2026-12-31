import { chats } from '../utils/data.ts';
import { Conversation } from './Conversation.tsx';

export const ChatPage = ({ chatId, onBack }: { chatId: number; onBack: () => void }) => (
    <Conversation chat={chats.find(({ id }) => id === chatId)!} onBack={onBack} />
);
