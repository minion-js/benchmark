import chatsFile from '../data/chats.json';
import peopleFile from '../data/people.json';
import NativeChatHost from '../specs/NativeChatHost';

export type Chat = {
    id: number;
    title: string;
    avatar: string;
    isGroup: boolean;
    preview: string;
    time: number;
    unread: number;
};

type Person = { id: number; name: string; avatar: string };

export type Photo = { file: string; width: number; height: number };
export type Video = Photo & { poster: string; seconds: number };
export type Voice = { file: string; seconds: number; wave: number[] };
export type LinkPreview = {
    url: string;
    site: string;
    title: string;
    description: string;
    image: string;
};

type MessageBase = { id: number; author: number; time: number };

export type PhotoMessage = MessageBase & { kind: 'photo'; photo: Photo };
export type VideoMessage = MessageBase & { kind: 'video'; video: Video };
export type VoiceMessage = MessageBase & { kind: 'voice'; voice: Voice };

export type Message =
    | (MessageBase & { kind: 'text' | 'emoji'; text: string })
    | (MessageBase & { kind: 'reply'; text: string; replyTo: number })
    | (MessageBase & { kind: 'link'; text: string; link: LinkPreview })
    | (MessageBase & { kind: 'sticker'; sticker: { file: string; sheet: string } })
    | PhotoMessage
    | VideoMessage
    | VoiceMessage;

export const chats: Chat[] = chatsFile;

const people = new Map<number, Person>(peopleFile.map((person) => [person.id, person]));

export const USER_ID = 0;

export const getAvatar = (author: number) => people.get(author)!.avatar;
export const getName = (author: number) => (author === USER_ID ? 'You' : people.get(author)!.name);

export const mediaUrl = (path: string) => `http://127.0.0.1:8787/${path}`;

export const loadMessages = async (chatId: number): Promise<Message[]> =>
    JSON.parse(await NativeChatHost.readAsset(`messages/${chatId}.json`));
