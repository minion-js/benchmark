import { View } from 'minion-js';
import { useRouter } from 'minion-js/react/router';
import { useCallback, useState } from 'react';

import { AppText } from '../../../../windows/chat-minion/src/components/AppText.tsx';
import { ChatList } from '../../../../windows/chat-minion/src/components/ChatList.tsx';
import { Header } from '../../../../windows/chat-minion/src/components/Header.tsx';
import { IconButton } from '../../../../windows/chat-minion/src/components/IconButton.tsx';
import { useTheme } from '../../../../windows/chat-minion/src/utils/theme.ts';

const ListPage = () => {
    const { colors } = useTheme();
    const router = useRouter();
    const [openedIds, setOpenedIds] = useState<ReadonlySet<number>>(new Set());

    const handleOpen = useCallback(
        (id: number) => {
            setOpenedIds((ids) => new Set(ids).add(id));
            router.goto(`/chat/${id}`);
        },
        [router],
    );

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            <Header>
                <AppText variant='title' style={{ flex: 1 }}>
                    Chats
                </AppText>
                <IconButton
                    icon='mdi:cog-outline'
                    label='Settings'
                    onPress={() => router.goto('/settings')}
                />
            </Header>
            <ChatList selectedId={undefined} openedIds={openedIds} onOpen={handleOpen} />
        </View>
    );
};

export default ListPage;
