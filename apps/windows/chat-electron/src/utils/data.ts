import type { Chat, Message, Person } from '../types';

const MEDIA_URL = 'http://127.0.0.1:8787';
const people = new Map<number, Person>();

const readJson = async <T>(name: string): Promise<T> => (await fetch(`data/${name}.json`)).json();

export const loadChats = () => readJson<Chat[]>('chats');

export const loadPeople = async () => {
    for (const person of await readJson<Person[]>('people')) people.set(person.id, person);
};

export const loadMessages = (chatId: number) => readJson<Message[]>(`messages/${chatId}`);

export const findPersonById = (id: number) => people.get(id)!;

export const nameOf = (author: number) => (author ? findPersonById(author).name : 'You');

export const textOf = (message: Message) => ('text' in message ? message.text : '');

export const mediaUrl = (file: string) => `${MEDIA_URL}/${file}`;
