import { useEffect } from 'react';
import { StatusBar } from 'react-native';

import NativeChatHost from '../specs/NativeChatHost';
import { useTheme } from '../utils/theme';

// the system bars over a photo or a video, both lie on black
export const OverlayBars = ({ isHidden = false }: { isHidden?: boolean }) => {
    const { isDark } = useTheme();

    useEffect(() => {
        NativeChatHost.setNavigationBar(isHidden, true);

        return () => NativeChatHost.setNavigationBar(false, isDark);
    }, [isHidden, isDark]);

    return <StatusBar barStyle='light-content' hidden={isHidden} />;
};
