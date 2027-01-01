import { Pressable, ScrollView, View, VirtualizedList } from 'minion-js';
import { memo } from 'react';

import { type Chat, chats } from '../utils/data.ts';
import { formatTime } from '../utils/format.ts';
import { useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';
import { WHEEL_STEP } from '../utils/wheel.ts';
import { AppText } from './AppText.tsx';
import { Avatar } from './Avatar.tsx';

const ROW_HEIGHT = 72;
const chatIds = chats.map(({ id }) => id);

type ChatRowProps = {
    chat: Chat;
    selected: boolean;
    unread: number;
    left: number;
    right: number;
    onOpen: (id: number) => void;
};

const ChatRow = memo(({ chat, selected, unread, left, right, onOpen }: ChatRowProps) => {
    const { colors } = useTheme();

    const getBackground = (isActive: boolean) => {
        if (selected) return colors.selected;

        return isActive ? colors.hover : undefined;
    };

    return (
        <Pressable
            onPress={() => onOpen(chat.id)}
            style={({ hovered, pressed }) => ({
                height: ROW_HEIGHT,
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 12 + left,
                gap: 12,
                backgroundColor: getBackground(hovered || pressed),
            })}
        >
            <Avatar file={chat.avatar} size={48} />
            <View
                style={{
                    flex: 1,
                    height: ROW_HEIGHT,
                    justifyContent: 'center',
                    paddingRight: 12 + right,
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

type ChatListProps = {
    selectedId: number | undefined;
    openedIds: ReadonlySet<number>;
    onOpen: (id: number) => void;
};

export const ChatList = ({ selectedId, openedIds, onOpen }: ChatListProps) => {
    const { left, right } = useBarInsets();

    return (
        <ScrollView wheelStep={WHEEL_STEP} style={{ flex: 1 }}>
            <VirtualizedList
                itemKeys={chatIds}
                itemSize={ROW_HEIGHT}
                renderItem={(index) => {
                    const chat = chats[index];

                    return (
                        <ChatRow
                            chat={chat}
                            selected={chat.id === selectedId}
                            unread={openedIds.has(chat.id) ? 0 : chat.unread}
                            left={left}
                            right={right}
                            onOpen={onOpen}
                        />
                    );
                }}
            />
        </ScrollView>
    );
};
