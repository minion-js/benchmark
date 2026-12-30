import { NavigationContainer } from '@react-navigation/native';
import {
    createStackNavigator,
    type StackCardStyleInterpolator,
    type StackNavigationOptions,
} from '@react-navigation/stack';
import { useEffect, useMemo, useState } from 'react';
import { Easing, StatusBar, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { ReducedMotionConfig, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PortalProvider } from 'react-native-teleport';

import type { Routes } from './navigation';
import { ChatPage } from './pages/ChatPage';
import { ListPage } from './pages/ListPage';
import { SettingsPage } from './pages/SettingsPage';
import NativeChatHost from './specs/NativeChatHost';
import { ThemeContext, type ThemeMode, themes } from './utils/theme';

const PARALLAX = 0.25;

const Stack = createStackNavigator<Routes>();

const slide: StackCardStyleInterpolator = ({ current, next, layouts: { screen } }) => ({
    cardStyle: {
        transform: [
            {
                translateX: current.progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [screen.width, 0],
                }),
            },
            {
                translateX: next
                    ? next.progress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -PARALLAX * screen.width],
                      })
                    : 0,
            },
        ],
    },
});

const TRANSITION = {
    animation: 'timing',
    config: { duration: 300, easing: Easing.bezier(0.2, 0, 0, 1) },
} as const;

const SCREEN_OPTIONS: StackNavigationOptions = {
    headerShown: false,
    gestureEnabled: false,
    cardStyleInterpolator: slide,
    cardShadowEnabled: false,
    transitionSpec: { open: TRANSITION, close: TRANSITION },
};

export const App = () => {
    const systemScheme = useColorScheme();
    const [mode, setMode] = useState<ThemeMode>('light');
    const isDark = (mode === 'system' ? systemScheme : mode) === 'dark';
    const theme = useMemo(
        () => ({ colors: themes[isDark ? 'dark' : 'light'], isDark, mode, setMode }),
        [isDark, mode],
    );

    useEffect(() => NativeChatHost.setNavigationBar(false, isDark), [isDark]);

    return (
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
            <ReducedMotionConfig mode={ReduceMotion.Never} />
            <SafeAreaProvider>
                <KeyboardProvider>
                    <PortalProvider>
                        <ThemeContext.Provider value={theme}>
                            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
                            <NavigationContainer>
                                <Stack.Navigator screenOptions={SCREEN_OPTIONS}>
                                    <Stack.Screen name='List' component={ListPage} />
                                    <Stack.Screen name='Chat' component={ChatPage} />
                                    <Stack.Screen name='Settings' component={SettingsPage} />
                                </Stack.Navigator>
                            </NavigationContainer>
                        </ThemeContext.Provider>
                    </PortalProvider>
                </KeyboardProvider>
            </SafeAreaProvider>
        </GestureHandlerRootView>
    );
};
