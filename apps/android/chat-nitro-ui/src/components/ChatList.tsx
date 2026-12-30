import { List, ListDataSource, View } from 'nitro-ui-renderer';
import { createContext, useContext } from 'react';

import { type Chat, chats } from '../utils/data.ts';
import { formatTime } from '../utils/format.ts';
import { useTheme } from '../utils/theme.ts';
import { AppText } from './AppText.tsx';
import { Avatar } from './Avatar.tsx';
import { Touchable } from './Touchable.tsx';

const ROW_HEIGHT = 72;

type ChatListProps = { openedIds: ReadonlySet<number>; onOpen: (id: number) => void };

const ChatListContext = createContext<ChatListProps>({ openedIds: new Set(), onOpen: () => {} });

const dataSource = new ListDataSource<{ chat: Chat }>();

dataSource.replaceData(
    chats.map((chat) => ({
        type: 'chat',
        key: String(chat.id),
        data: chat,
        height: ROW_HEIGHT,
    })),
);

const ChatRow = ({ chat }: { chat: Chat }) => {
    const { colors } = useTheme();
    const { openedIds, onOpen } = useContext(ChatListContext);
    const unread = openedIds.has(chat.id) ? 0 : chat.unread;

    return (
        <Touchable
            pressedColor={colors.hover}
            onPress={() => onOpen(chat.id)}
            layout={{
                height: ROW_HEIGHT,
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 12,
                gap: 12,
            }}
        >
            <Avatar file={chat.avatar} size={48} />
            <View
                layout={{
                    flex: 1,
                    height: ROW_HEIGHT,
                    justifyContent: 'center',
                    paddingRight: 12,
                    paddingBottom: 1,
                }}
            >
                <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <AppText
                        variant='name'
                        numberOfLines={1}
                        text={chat.title}
                        layout={{ flex: 1 }}
                    />
                    <AppText variant='small' text={formatTime(chat.time)} color={colors.muted} />
                </View>
                <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <AppText
                        numberOfLines={1}
                        text={chat.preview}
                        color={colors.muted}
                        layout={{ flex: 1 }}
                    />
                    {unread > 0 && (
                        <View
                            layout={{
                                minWidth: 20,
                                height: 20,
                                paddingHorizontal: 6,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                            style={{ cornerRadius: 10, background: colors.accent }}
                        >
                            <AppText
                                variant='small'
                                text={String(unread)}
                                color={colors.onAccent}
                            />
                        </View>
                    )}
                </View>
                <View
                    layout={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1 }}
                    style={{ background: colors.line }}
                />
            </View>
        </Touchable>
    );
};

const renderers = {
    chat: ({ item }: { item: { key: string; data: Chat } }) => (
        <ChatRow key={item.key} chat={item.data} />
    ),
};

export const ChatList = (props: ChatListProps) => (
    <ChatListContext value={props}>
        <List
            dataSource={dataSource}
            renderers={renderers}
            estimatedItemSize={ROW_HEIGHT}
            layout={{ flex: 1 }}
        />
    </ChatListContext>
);
