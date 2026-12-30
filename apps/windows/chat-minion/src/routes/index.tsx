import { View } from 'minion-js';

import { AppText } from '../components/AppText.tsx';
import { useTheme } from '../utils/theme.ts';

const EmptyPage = () => {
    const { colors } = useTheme();

    return (
        <View
            style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.canvas,
            }}
        >
            <AppText style={{ color: colors.muted }}>Select a chat</AppText>
        </View>
    );
};

export default EmptyPage;
