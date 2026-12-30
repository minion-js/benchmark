import { View } from 'minion-js';
import { usePage, useRouter } from 'minion-js/react/router';
import { type ReactNode, useCallback, useState } from 'react';

import { AppText } from '../components/AppText.tsx';
import { ChatList } from '../components/ChatList.tsx';
import { Header } from '../components/Header.tsx';
import { IconButton } from '../components/IconButton.tsx';
import { Settings } from '../components/Settings.tsx';
import { CoveredContext } from '../utils/covered.ts';
import { EASING } from '../utils/motion.ts';
import { useTheme } from '../utils/theme.ts';

const SETTINGS_MOTION = { opacity: 0, translateX: 24, duration: 200, easing: EASING };

const Layout = ({ children }: { children?: ReactNode }) => {
    const { colors } = useTheme();
    const router = useRouter();
    const { params } = usePage();
    const [openedIds, setOpenedIds] = useState<ReadonlySet<number>>(new Set());
    const [areSettingsOpen, setAreSettingsOpen] = useState(false);
    const selectedId = params.id ? Number(params.id) : undefined;

    const handleOpen = useCallback(
        (id: number) => {
            setAreSettingsOpen(false);

            if (id === selectedId) return;

            setOpenedIds((ids) => new Set(ids).add(id));
            router.reset(`/chat/${id}`);
        },
        [router, selectedId],
    );

    return (
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
            <View style={{ width: 320 }}>
                <Header>
                    <AppText variant='title' style={{ flex: 1 }}>
                        Chats
                    </AppText>
                    <IconButton
                        icon='mdi:cog-outline'
                        label='Settings'
                        onPress={() => setAreSettingsOpen((isOpen) => !isOpen)}
                    />
                </Header>
                <ChatList selectedId={selectedId} openedIds={openedIds} onOpen={handleOpen} />
            </View>
            <View
                style={{
                    flex: 1,
                    overflow: 'hidden',
                    borderLeftWidth: 1,
                    borderColor: colors.line,
                }}
            >
                <CoveredContext.Provider value={areSettingsOpen}>
                    {children}
                </CoveredContext.Provider>
                {areSettingsOpen && (
                    <View
                        enter={SETTINGS_MOTION}
                        exit={SETTINGS_MOTION}
                        style={{
                            position: 'absolute',
                            left: 0,
                            top: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: colors.background,
                        }}
                    >
                        <Settings onClose={() => setAreSettingsOpen(false)} />
                    </View>
                )}
            </View>
        </View>
    );
};

export default Layout;
