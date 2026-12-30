import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '../components/AppText';
import { ChatList } from '../components/ChatList';
import { Header } from '../components/Header';
import { IconButton } from '../components/IconButton';
import type { PageProps } from '../navigation';
import { useTheme } from '../utils/theme';

export const ListPage = ({ navigation }: PageProps<'List'>) => {
    const { colors } = useTheme();
    const [openedIds, setOpenedIds] = useState<ReadonlySet<number>>(new Set());

    const handleOpen = useCallback(
        (id: number) => {
            setOpenedIds((ids) => new Set(ids).add(id));
            navigation.navigate('Chat', { id });
        },
        [navigation],
    );

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            <Header>
                <AppText variant='title' style={{ flex: 1 }}>
                    Chats
                </AppText>
                <IconButton
                    icon='settings'
                    label='Settings'
                    onPress={() => navigation.navigate('Settings')}
                />
            </Header>
            <ChatList openedIds={openedIds} onOpen={handleOpen} />
        </View>
    );
};
