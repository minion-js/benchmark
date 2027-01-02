import { KeyboardAvoidingView, TextInput, View } from 'minion-js';
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { CoveredContext } from '../utils/covered.ts';
import { chats, loadMessages, type Message, type PhotoMessage, USER_ID } from '../utils/data.ts';
import { subscribeStream } from '../utils/stream.ts';
import { TEXT_STYLES } from '../utils/metrics.ts';
import { useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';
import { useDismiss } from '../utils/useDismiss.ts';
import { useVoicePlayer } from '../utils/useVoicePlayer.ts';
import { AppText } from './AppText.tsx';
import { Avatar } from './Avatar.tsx';
import { Composer } from './Composer.tsx';
import { Header } from './Header.tsx';
import { IconButton } from './IconButton.tsx';
import { type JumpTarget, MessageList } from './MessageList.tsx';
import type { MountedMessage } from './MessageRow.tsx';
import { PhotoViewer } from './PhotoViewer.tsx';
import { SearchResults } from './SearchResults.tsx';
import { TypingRow } from './TypingRow.tsx';

const STREAM_CHAT_ID = 1;
const SENT_DELAY_SECONDS = 60;

type ConversationProps = { chatId: number; onBack?: () => void };

export const Conversation = ({ chatId, onBack }: ConversationProps) => {
    const { colors } = useTheme();
    // empty until they are loaded, the header and the composer do not wait for them
    const [messages, setMessages] = useState<Message[]>([]);
    const [typingAuthor, setTypingAuthor] = useState<number | null>(null);
    const [query, setQuery] = useState<string>();
    const [target, setTarget] = useState<JumpTarget>();
    const [openPhotoId, setOpenPhotoId] = useState<number>();
    const [mounted] = useState(() => new Map<number, MountedMessage>());
    const voice = useVoicePlayer();
    const { bottom } = useBarInsets();
    const isCovered = useContext(CoveredContext);
    const chat = chats.find(({ id }) => id === chatId)!;
    const isLoaded = messages.length > 0;
    const isSearching = query !== undefined;
    const search = query?.toLowerCase();

    useEffect(() => {
        void loadMessages(chatId).then(setMessages);
    }, [chatId]);

    useEffect(() => {
        if (!isLoaded || chatId !== STREAM_CHAT_ID) return;

        return subscribeStream((event) => {
            if (event.type === 'typing') setTypingAuthor(event.author);
            else setMessages((current) => [...current, event.message]);
        });
    }, [chatId, isLoaded]);

    const searchable = useMemo(() => {
        if (!isSearching) return [];

        return messages
            .flatMap((message) =>
                'text' in message
                    ? [{ message, text: message.text, lowerCased: message.text.toLowerCase() }]
                    : [],
            )
            .reverse();
    }, [messages, isSearching]);

    const results = useMemo(
        () => (search ? searchable.filter(({ lowerCased }) => lowerCased.includes(search)) : []),
        [searchable, search],
    );

    const photos = useMemo(
        () => messages.filter((message): message is PhotoMessage => message.kind === 'photo'),
        [messages],
    );

    const handleQuotePress = useCallback(
        (id: number) => setTarget({ id, closesKeyboard: false }),
        [],
    );

    // the keyboard leaves with the search field
    const handleResultPress = useCallback((id: number) => {
        setQuery(undefined);
        setTarget({ id, closesKeyboard: true });
    }, []);

    const handleSend = (text: string) => {
        if (!isLoaded) return;

        setMessages((current) => [
            ...current,
            {
                id: -current.length,
                author: USER_ID,
                time: current.at(-1)!.time + SENT_DELAY_SECONDS,
                kind: 'text',
                text,
            },
        ]);
    };

    useDismiss(() => setQuery(undefined), isSearching);

    return (
        <View style={{ flex: 1, paddingBottom: bottom, backgroundColor: colors.background }}>
            <KeyboardAvoidingView style={{ flex: 1 }}>
                <Header>
                    {isSearching ? (
                        <>
                            <TextInput
                                accessibilityLabel='Search'
                                autoFocus
                                value={query}
                                placeholder='Search'
                                placeholderTextColor={colors.muted}
                                cursorColor={colors.accent}
                                allowFontScaling={false}
                                onValueChange={setQuery}
                                style={{
                                    ...TEXT_STYLES.body,
                                    flex: 1,
                                    height: 40,
                                    color: colors.text,
                                }}
                            />
                            {search && (
                                <AppText variant='small' style={{ color: colors.muted }}>
                                    {`${results.length} ${results.length === 1 ? 'result' : 'results'}`}
                                </AppText>
                            )}
                            <IconButton
                                icon='mdi:close'
                                label='Close search'
                                onPress={() => setQuery(undefined)}
                            />
                        </>
                    ) : (
                        <>
                            {onBack && (
                                <IconButton icon='mdi:arrow-left' label='Back' onPress={onBack} />
                            )}
                            <Avatar file={chat.avatar} size={32} />
                            <AppText variant='title' numberOfLines={1} style={{ flex: 1 }}>
                                {chat.title}
                            </AppText>
                            <IconButton
                                icon='mdi:magnify'
                                label='Search'
                                onPress={() => isLoaded && setQuery('')}
                            />
                        </>
                    )}
                </Header>
                <View style={{ flex: 1, backgroundColor: colors.canvas }}>
                    {isLoaded && (
                        <MessageList
                            messages={messages}
                            group={chat.isGroup}
                            voice={voice}
                            mounted={mounted}
                            covered={isSearching || isCovered || openPhotoId !== undefined}
                            target={target}
                            onQuotePress={handleQuotePress}
                            onPhotoPress={setOpenPhotoId}
                        />
                    )}
                    {typingAuthor !== null && <TypingRow author={typingAuthor} />}
                    {isSearching && (
                        <SearchResults
                            results={results}
                            query={search ?? ''}
                            onSelect={handleResultPress}
                        />
                    )}
                </View>
                <Composer onSend={handleSend} />
            </KeyboardAvoidingView>
            {openPhotoId !== undefined && (
                <PhotoViewer
                    photos={photos}
                    initialId={openPhotoId}
                    getPlace={(id) => mounted.get(id)?.anchor.measureInWindow() ?? null}
                    onClosed={() => setOpenPhotoId(undefined)}
                />
            )}
        </View>
    );
};
