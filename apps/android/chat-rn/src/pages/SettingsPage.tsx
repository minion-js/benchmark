import { Pressable, View } from 'react-native';

import { AppText } from '../components/AppText';
import { Header } from '../components/Header';
import { IconButton } from '../components/IconButton';
import type { PageProps } from '../navigation';
import { type ThemeMode, useTheme } from '../utils/theme';

const MODES: { mode: ThemeMode; label: string }[] = [
    { mode: 'system', label: 'System' },
    { mode: 'light', label: 'Light' },
    { mode: 'dark', label: 'Dark' },
];

export const SettingsPage = ({ navigation }: PageProps<'Settings'>) => {
    const { colors, mode: currentMode, setMode } = useTheme();

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            <Header>
                <IconButton icon='back' label='Back' onPress={navigation.goBack} />
                <AppText variant='title'>Settings</AppText>
            </Header>
            {MODES.map(({ mode, label }) => {
                const isChecked = mode === currentMode;

                return (
                    <Pressable
                        key={mode}
                        accessibilityRole='radio'
                        accessibilityState={{ checked: isChecked }}
                        onPress={() => setMode(mode)}
                        style={({ pressed }) => ({
                            height: 56,
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingHorizontal: 16,
                            gap: 12,
                            backgroundColor: pressed ? colors.hover : undefined,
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
                                borderColor: isChecked ? colors.accent : colors.muted,
                            }}
                        >
                            {isChecked && (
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
                );
            })}
        </View>
    );
};
