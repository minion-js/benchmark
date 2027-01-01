import { Pressable, View } from 'minion-js';

import { type ThemeMode, useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';
import { AppText } from './AppText.tsx';
import { Header } from './Header.tsx';
import { IconButton } from './IconButton.tsx';

const MODES: { mode: ThemeMode; label: string }[] = [
    { mode: 'system', label: 'System' },
    { mode: 'light', label: 'Light' },
    { mode: 'dark', label: 'Dark' },
];

export const Settings = ({ onClose }: { onClose: () => void }) => {
    const { colors, mode: currentMode, setMode } = useTheme();
    const { left, right } = useBarInsets();

    return (
        <>
            <Header>
                <IconButton icon='mdi:arrow-left' label='Back' onPress={onClose} />
                <AppText variant='title'>Settings</AppText>
            </Header>
            {MODES.map(({ mode, label }) => (
                <Pressable
                    key={mode}
                    accessibilityRole='radio'
                    accessibilityState={{ checked: mode === currentMode }}
                    onPress={() => setMode(mode)}
                    style={({ hovered, pressed }) => ({
                        height: 56,
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingLeft: 16 + left,
                        paddingRight: 16 + right,
                        gap: 12,
                        backgroundColor: hovered || pressed ? colors.hover : undefined,
                    })}
                >
                    <View
                        style={{
                            width: 20,
                            height: 20,
                            borderRadius: 10,
                            borderWidth: 2,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderColor: mode === currentMode ? colors.accent : colors.muted,
                        }}
                    >
                        {mode === currentMode && (
                            <View
                                style={{
                                    width: 10,
                                    height: 10,
                                    borderRadius: 5,
                                    backgroundColor: colors.accent,
                                }}
                            />
                        )}
                    </View>
                    <AppText>{label}</AppText>
                </Pressable>
            ))}
        </>
    );
};
