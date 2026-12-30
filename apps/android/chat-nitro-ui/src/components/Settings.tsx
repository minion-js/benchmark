import { View } from 'nitro-ui-renderer';

import arrowLeft from '../assets/arrow-left.svg';
import { type ThemeMode, useTheme } from '../utils/theme.ts';
import { AppText } from './AppText.tsx';
import { Header } from './Header.tsx';
import { IconButton } from './IconButton.tsx';
import { Touchable } from './Touchable.tsx';

const MODES: { mode: ThemeMode; label: string }[] = [
    { mode: 'system', label: 'System' },
    { mode: 'light', label: 'Light' },
    { mode: 'dark', label: 'Dark' },
];

export const Settings = ({ onClose }: { onClose: () => void }) => {
    const { colors, mode: currentMode, setMode } = useTheme();

    return (
        <View layout={{ flex: 1 }} style={{ background: colors.background }}>
            <Header>
                <IconButton icon={arrowLeft} onPress={onClose} />
                <AppText variant='title' text='Settings' />
            </Header>
            {MODES.map(({ mode, label }) => (
                <Touchable
                    key={mode}
                    pressedColor={colors.hover}
                    onPress={() => setMode(mode)}
                    layout={{
                        height: 56,
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingHorizontal: 16,
                        gap: 12,
                    }}
                >
                    <View
                        layout={{
                            width: 20,
                            height: 20,
                            borderWidth: 2,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                        style={{
                            cornerRadius: 10,
                            borderColor: mode === currentMode ? colors.accent : colors.muted,
                        }}
                    >
                        {mode === currentMode && (
                            <View
                                layout={{ width: 10, height: 10 }}
                                style={{ cornerRadius: 5, background: colors.accent }}
                            />
                        )}
                    </View>
                    <AppText text={label} />
                </Touchable>
            ))}
        </View>
    );
};
