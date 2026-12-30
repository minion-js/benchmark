import { FlashList } from '@shopify/flash-list';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { type Chat, chats } from '../utils/data';
import { formatTime } from '../utils/format';
import { useTheme } from '../utils/theme';
import { AppText } from './AppText';
import { Avatar } from './Avatar';

const ROW_HEIGHT = 72;

type ChatRowProps = { chat: Chat; unread: number; onOpen: (id: number) => void };

const ChatRow = memo(({ chat, unread, onOpen }: ChatRowProps) => {
    const { colors } = useTheme();

    return (
        <Pressable
            onPress={() => onOpen(chat.id)}
            style={({ pressed }) => ({
                height: ROW_HEIGHT,
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 12,
                gap: 12,
                backgroundColor: pressed ? colors.hover : undefined,
            })}
        >
            <Avatar file={chat.avatar} size={48} />
            <View
                style={{
                    flex: 1,
                    height: ROW_HEIGHT,
                    justifyContent: 'center',
                    paddingRight: 12,
                    borderBottomWidth: 1,
                    borderColor: colors.line,
                }}
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <AppText variant='name' numberOfLines={1} style={{ flex: 1 }}>
                        {chat.title}
                    </AppText>
                    <AppText variant='small' style={{ color: colors.muted }}>
                        {formatTime(chat.time)}
                    </AppText>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <AppText numberOfLines={1} style={{ flex: 1, color: colors.muted }}>
                        {chat.preview}
                    </AppText>
                    {unread > 0 && (
                        <View
                            style={{
                                minWidth: 20,
                                height: 20,
                                paddingHorizontal: 6,
                                borderRadius: 10,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: colors.accent,
                            }}
                        >
                            <AppText variant='small' style={{ color: colors.onAccent }}>
                                {unread}
                            </AppText>
                        </View>
                    )}
                </View>
            </View>
        </Pressable>
    );
});

type ChatListProps = { openedIds: ReadonlySet<number>; onOpen: (id: number) => void };

export const ChatList = ({ openedIds, onOpen }: ChatListProps) => (
    <FlashList
        data={chats}
        extraData={openedIds}
        keyExtractor={({ id }) => String(id)}
        renderItem={({ item }) => (
            <ChatRow
                chat={item}
                unread={openedIds.has(item.id) ? 0 : item.unread}
                onOpen={onOpen}
            />
        )}
    />
);
