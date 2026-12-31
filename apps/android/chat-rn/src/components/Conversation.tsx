import { useCallback, useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { KeyboardStickyView, useKeyboardState } from 'react-native-keyboard-controller';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { PortalHost } from 'react-native-teleport';

import { type Chat, loadMessages, type Message, type PhotoMessage, USER_ID } from '../utils/data';
import { FILL, measure, type Rect } from '../utils/layout';
import { TEXT_STYLES } from '../utils/metrics';
import { PlacesContext } from '../utils/places';
import { subscribeStream } from '../utils/stream';
import { useTheme } from '../utils/theme';
import { useDismiss } from '../utils/useDismiss';
import { useVoicePlayer } from '../utils/useVoicePlayer';
import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Composer } from './Composer';
import { Header } from './Header';
import { IconButton } from './IconButton';
import { MessageList } from './MessageList';
import { type MenuTarget, MessageMenu } from './MessageMenu';
import { PhotoViewer } from './PhotoViewer';
import { SearchResults } from './SearchResults';
import { TypingRow } from './TypingRow';
import { OVERLAY_HOST } from './VideoBubble';
import { VoicePlayback } from './VoicePlayback';

const STREAM_CHAT_ID = 1;
const SENT_DELAY_SECONDS = 60;

type ConversationProps = { chat: Chat; onBack: () => void };

export const Conversation = ({ chat, onBack }: ConversationProps) => {
    const { colors } = useTheme();
    const currentInsets = useSafeAreaInsets();
    // the bars hide during a full-screen video, the conversation below keeps its place
    const [insets] = useState(currentInsets);
    const [messages, setMessages] = useState<Message[]>([]);
    const [typingAuthor, setTypingAuthor] = useState<number | null>(null);
    const [query, setQuery] = useState<string>();
    const [target, setTarget] = useState<{ id: number }>();
    const [openPhoto, setOpenPhoto] = useState<{ id: number; place: Rect }>();
    const [menuTarget, setMenuTarget] = useState<MenuTarget>();
    const [isVideoExpanded, setIsVideoExpanded] = useState(false);
    const [isListFrozen, setIsListFrozen] = useState(false);
    const [places] = useState(() => new Map());
    const voice = useVoicePlayer();
    const isKeyboardVisible = useKeyboardState((state) => state.isVisible);
    const keyboardHeight = useKeyboardState((state) => state.height);
    const isLoaded = messages.length > 0;
    const isSearching = query !== undefined;
    const search = query?.toLowerCase();

    // the keyboard of the search closes before the messages follow the keyboard again
    if (isSearching && !isListFrozen) setIsListFrozen(true);
    if (!isSearching && isListFrozen && !isKeyboardVisible) setIsListFrozen(false);

    useEffect(() => {
        void loadMessages(chat.id).then(setMessages);
    }, [chat.id]);

    useEffect(() => {
        if (!isLoaded || chat.id !== STREAM_CHAT_ID) return;

        return subscribeStream((event) => {
            if (event.type === 'typing') setTypingAuthor(event.author);
            else setMessages((current) => [...current, event.message]);
        });
    }, [chat.id, isLoaded]);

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

    const getPlace = useCallback(
        async (id: number) => {
            const view = places.get(id)?.current;

            return view ? measure(view) : undefined;
        },
        [places],
    );

    const handleJump = useCallback((id: number) => {
        setQuery(undefined);
        setTarget({ id });
    }, []);

    const handlePhotoPress = useCallback(
        async (id: number) => setOpenPhoto({ id, place: (await getPlace(id))! }),
        [getPlace],
    );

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
        <SafeAreaInsetsContext.Provider value={insets}>
            <PlacesContext.Provider value={places}>
                <View
                    style={{
                        flex: 1,
                        paddingBottom: insets.bottom,
                        backgroundColor: colors.background,
                    }}
                >
                    <Header>
                        {isSearching ? (
                            <>
                                <TextInput
                                    autoFocus
                                    value={query}
                                    placeholder='Search'
                                    placeholderTextColor={colors.muted}
                                    cursorColor={colors.accent}
                                    allowFontScaling={false}
                                    onChangeText={setQuery}
                                    style={{
                                        ...TEXT_STYLES.body,
                                        flex: 1,
                                        height: 40,
                                        padding: 0,
                                        color: colors.text,
                                    }}
                                />
                                {search && (
                                    <AppText variant='small' style={{ color: colors.muted }}>
                                        {`${results.length} ${results.length === 1 ? 'result' : 'results'}`}
                                    </AppText>
                                )}
                                <IconButton
                                    icon='close'
                                    label='Close search'
                                    onPress={() => setQuery(undefined)}
                                />
                            </>
                        ) : (
                            <>
                                <IconButton icon='back' label='Back' onPress={onBack} />
                                <Avatar file={chat.avatar} size={32} />
                                <AppText variant='title' numberOfLines={1} style={{ flex: 1 }}>
                                    {chat.title}
                                </AppText>
                                <IconButton
                                    icon='search'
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
                                isGroup={chat.isGroup}
                                voice={voice}
                                isFrozen={isListFrozen}
                                target={target}
                                onQuotePress={handleJump}
                                onPhotoPress={handlePhotoPress}
                                onVideoExpandedChange={setIsVideoExpanded}
                                onLongPress={setMenuTarget}
                            />
                        )}
                        {isSearching && (
                            <SearchResults
                                results={results}
                                query={search ?? ''}
                                bottomInset={Math.max(0, keyboardHeight - insets.bottom)}
                                onSelect={handleJump}
                            />
                        )}
                    </View>
                    <KeyboardStickyView offset={{ opened: insets.bottom }}>
                        {typingAuthor !== null && <TypingRow author={typingAuthor} />}
                        <Composer onSend={handleSend} />
                    </KeyboardStickyView>
                    {voice.message && (
                        <VoicePlayback
                            key={voice.message.id}
                            message={voice.message}
                            voice={voice}
                        />
                    )}
                    {isVideoExpanded && <PortalHost name={OVERLAY_HOST} style={FILL} />}
                    {openPhoto && (
                        <PhotoViewer
                            photos={photos}
                            initialId={openPhoto.id}
                            initialPlace={openPhoto.place}
                            getPlace={getPlace}
                            onClosed={() => setOpenPhoto(undefined)}
                        />
                    )}
                    {menuTarget && (
                        <MessageMenu
                            target={menuTarget}
                            onClosed={() => setMenuTarget(undefined)}
                        />
                    )}
                </View>
            </PlacesContext.Provider>
        </SafeAreaInsetsContext.Provider>
    );
};
