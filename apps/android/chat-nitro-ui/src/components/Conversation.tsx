import {
    Keyboard,
    type LongPressGestureRecognizer,
    type TextInputRef,
    useKeyboardInset,
    View,
    type ViewRef,
} from 'nitro-ui-renderer';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import arrowLeft from '../assets/arrow-left.svg';
import closeIcon from '../assets/close.svg';
import magnify from '../assets/magnify.svg';
import { ConversationContext, type MountedMessages } from '../utils/conversation.ts';
import {
    type Chat,
    loadMessages,
    type Message,
    type PhotoMessage,
    USER_ID,
    type VideoMessage,
} from '../utils/data.ts';
import { getPlace } from '../utils/getPlace.ts';
import { subscribeStream } from '../utils/stream.ts';
import { useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';
import { useDismiss } from '../utils/useDismiss.ts';
import { useVideos } from '../utils/useVideos.ts';
import { useVoicePlayer } from '../utils/useVoicePlayer.ts';
import { AppInput } from './AppInput.tsx';
import { AppText } from './AppText.tsx';
import { Avatar } from './Avatar.tsx';
import { Composer } from './Composer.tsx';
import type { Place } from './ExpandingMedia.tsx';
import { FullscreenVideo } from './FullscreenVideo.tsx';
import { Header } from './Header.tsx';
import { IconButton } from './IconButton.tsx';
import { MessageList } from './MessageList.tsx';
import { MessageMenu } from './MessageMenu.tsx';
import { PhotoViewer } from './PhotoViewer.tsx';
import { SearchResults } from './SearchResults.tsx';
import { TypingRow } from './TypingRow.tsx';

const STREAM_CHAT_ID = 1;
const SENT_DELAY_SECONDS = 60;

// only this part follows the keyboard in every frame
const KeyboardArea = ({ children }: { children: ReactNode }) => {
    const { colors } = useTheme();
    const { bottom } = useBarInsets();
    const keyboardInset = useKeyboardInset();

    return (
        <View
            layout={{ flex: 1, paddingBottom: bottom + keyboardInset }}
            style={{ background: colors.background }}
        >
            {children}
        </View>
    );
};

type ConversationProps = { chat: Chat; onBack: () => void };

export const Conversation = ({ chat, onBack }: ConversationProps) => {
    const { colors } = useTheme();
    const [messages, setMessages] = useState<Message[]>([]);
    const [typingAuthor, setTypingAuthor] = useState<number | null>(null);
    const [query, setQuery] = useState<string>();
    const [target, setTarget] = useState<{ id: number }>();
    const [openPhotoId, setOpenPhotoId] = useState<number>();
    const [openVideo, setOpenVideo] = useState<{ message: VideoMessage; origin?: Place }>();
    const [menu, setMenu] = useState<{ message: Message; x: number; y: number }>();
    const [mounted] = useState<MountedMessages>(() => new Map());
    const [enteringIds] = useState(() => new Set<number>());
    const root = useRef<ViewRef>(null);
    const area = useRef<ViewRef>(null);
    const searchInput = useRef<TextInputRef>(null);
    const voice = useVoicePlayer();
    const videos = useVideos(area, mounted);
    const isLoaded = messages.length > 0;
    const isSearching = query !== undefined;
    const search = query?.toLowerCase();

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

    useEffect(() => {
        if (isSearching) searchInput.current!.focus();
    }, [isSearching]);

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

    const closeSearch = useCallback(() => {
        void Keyboard.dismiss();
        setQuery(undefined);
    }, []);

    const handleJump = useCallback(
        (id: number) => {
            closeSearch();
            setTarget({ id });
        },
        [closeSearch],
    );

    const handleQuotePress = useCallback((id: number) => setTarget({ id }), []);

    const handlePhotoPress = useCallback((id: number) => {
        void Keyboard.dismiss();
        setOpenPhotoId(id);
    }, []);

    const { expand } = videos;

    const handleVideoPress = useCallback(
        (message: VideoMessage) => {
            void Keyboard.dismiss();
            expand(message);
            setOpenVideo({ message, origin: getPlace(mounted, message.id) });
        },
        [expand, mounted],
    );

    const handleMenu = useCallback((message: Message, press: LongPressGestureRecognizer) => {
        setMenu({ message, ...press.location(root.current!) });
    }, []);

    const handleSend = useCallback(
        (text: string) => {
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
        },
        [isLoaded],
    );

    useDismiss(closeSearch, isSearching);

    const context = useMemo(
        () => ({
            isGroup: chat.isGroup,
            mounted,
            enteringIds,
            videoPlayers: videos.players,
            expandedVideoId: videos.expandedId,
            voiceId: voice.id,
            voicePlayer: voice.player,
            isVoicePlaying: voice.isPlaying,
            onVoiceToggle: voice.toggle,
            onQuotePress: handleQuotePress,
            onPhotoPress: handlePhotoPress,
            onVideoPress: handleVideoPress,
            onMenu: handleMenu,
        }),
        [
            chat.isGroup,
            mounted,
            enteringIds,
            videos.players,
            videos.expandedId,
            voice.id,
            voice.player,
            voice.isPlaying,
            voice.toggle,
            handleQuotePress,
            handlePhotoPress,
            handleVideoPress,
            handleMenu,
        ],
    );

    const openPlayer = openVideo && videos.players.get(openVideo.message.id);

    return (
        <View ref={root} layout={{ flex: 1 }}>
            <KeyboardArea>
                <Header>
                    {isSearching ? (
                        <>
                            <AppInput
                                ref={searchInput}
                                placeholder='Search'
                                onTextChanged={({ text }) => setQuery(text)}
                                layout={{ flex: 1, height: 40 }}
                            />
                            {search && (
                                <AppText
                                    variant='small'
                                    text={`${results.length} ${results.length === 1 ? 'result' : 'results'}`}
                                    color={colors.muted}
                                />
                            )}
                            <IconButton icon={closeIcon} onPress={closeSearch} />
                        </>
                    ) : (
                        <>
                            <IconButton icon={arrowLeft} onPress={onBack} />
                            <Avatar file={chat.avatar} size={32} />
                            <AppText
                                variant='title'
                                numberOfLines={1}
                                text={chat.title}
                                layout={{ flex: 1 }}
                            />
                            <IconButton icon={magnify} onPress={() => isLoaded && setQuery('')} />
                        </>
                    )}
                </Header>
                <View layout={{ flex: 1 }} style={{ background: colors.canvas }}>
                    {isLoaded && (
                        <ConversationContext value={context}>
                            <MessageList
                                messages={messages}
                                area={area}
                                target={target}
                                onMove={videos.handleMove}
                            />
                        </ConversationContext>
                    )}
                    {typingAuthor !== null && <TypingRow author={typingAuthor} />}
                    {isSearching && (
                        <SearchResults
                            results={results}
                            query={search ?? ''}
                            onSelect={handleJump}
                        />
                    )}
                </View>
                <Composer onSend={handleSend} />
            </KeyboardArea>
            {menu && (
                <MessageMenu key={menu.message.id} {...menu} onClosed={() => setMenu(undefined)} />
            )}
            {openPhotoId !== undefined && (
                <PhotoViewer
                    photos={photos}
                    initialId={openPhotoId}
                    getOrigin={(id) => getPlace(mounted, id)}
                    onClosed={() => setOpenPhotoId(undefined)}
                />
            )}
            {openVideo && openPlayer && (
                <FullscreenVideo
                    video={openVideo.message.video}
                    player={openPlayer}
                    origin={openVideo.origin}
                    onClosed={() => {
                        setOpenVideo(undefined);
                        videos.collapse();
                    }}
                />
            )}
        </View>
    );
};
