import { Keyboard, View, type ViewRef } from 'nitro-ui-renderer';
import { useCallback, useEffect, useRef, useState } from 'react';

import cogOutline from '../assets/cog-outline.svg';
import { FILL } from '../utils/metrics.ts';
import { PAGE_DURATION, runMotion } from '../utils/motion.ts';
import { useTheme } from '../utils/theme.ts';
import { useDismiss } from '../utils/useDismiss.ts';
import { useWindowSize } from '../utils/useWindowSize.ts';
import { AppText } from './AppText.tsx';
import { ChatList } from './ChatList.tsx';
import { ChatPage } from './ChatPage.tsx';
import { Header } from './Header.tsx';
import { IconButton } from './IconButton.tsx';
import { Settings } from './Settings.tsx';
import { Touchable } from './Touchable.tsx';

const PARALLAX = 0.25;

// the stack of nitro-ui-navigation can only fade on Android, so the pages move here
export const Pages = () => {
    const { colors } = useTheme();
    const { width } = useWindowSize();
    const [openedIds, setOpenedIds] = useState<ReadonlySet<number>>(new Set());
    const [page, setPage] = useState<{ chatId?: number }>();
    const [isOpen, setIsOpen] = useState(false);
    const listPage = useRef<ViewRef>(null);
    const topPage = useRef<ViewRef>(null);
    const position = useRef(0);

    useEffect(() => {
        if (!page) return;

        const start = position.current;
        const end = isOpen ? 1 : 0;

        listPage.current!.setHidden(false);

        return runMotion({
            duration: PAGE_DURATION,
            onFrame: (progress) => {
                const place = start + (end - start) * progress;

                position.current = place;
                listPage.current!.setTranslation(-PARALLAX * width * place, 0, 0);
                topPage.current!.setTranslation(width * (1 - place), 0, 0);
            },
            onEnd: () => {
                if (isOpen) listPage.current!.setHidden(true);
                else setPage(undefined);
            },
        });
    }, [page, isOpen]);

    const handleOpen = useCallback((id: number) => {
        setOpenedIds((ids) => new Set(ids).add(id));
        setPage({ chatId: id });
        setIsOpen(true);
    }, []);

    const openSettings = () => {
        setPage({});
        setIsOpen(true);
    };

    const goBack = useCallback(() => {
        void Keyboard.dismiss();
        setIsOpen(false);
    }, []);

    useDismiss(goBack, isOpen);

    return (
        <View layout={{ flex: 1, overflow: 'hidden' }} style={{ background: colors.background }}>
            <View ref={listPage} layout={FILL} style={{ background: colors.background }}>
                <Header>
                    <AppText variant='title' text='Chats' layout={{ flex: 1 }} />
                    <IconButton icon={cogOutline} onPress={openSettings} />
                </Header>
                <ChatList openedIds={openedIds} onOpen={handleOpen} />
            </View>
            {page && (
                <Touchable key={page.chatId} layout={FILL}>
                    <View ref={topPage} layout={FILL} style={{ translateX: width }}>
                        {page.chatId === undefined ? (
                            <Settings onClose={goBack} />
                        ) : (
                            <ChatPage chatId={page.chatId} onBack={goBack} />
                        )}
                    </View>
                </Touchable>
            )}
        </View>
    );
};
