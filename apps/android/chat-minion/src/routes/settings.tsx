import { useMinionApp, View } from 'minion-js';

import { Settings } from '../../../../windows/chat-minion/src/components/Settings.tsx';
import { useTheme } from '../../../../windows/chat-minion/src/utils/theme.ts';

const SettingsPage = () => {
    const { colors } = useTheme();
    const { router } = useMinionApp();

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            <Settings onClose={() => router.back()} />
        </View>
    );
};

export default SettingsPage;
