import {
    createStackNavigator,
    NavigationContainer,
    useNavigation,
    type StackNavigationProp,
} from 'nitro-ui-navigation';
import { useColorScheme } from 'nitro-ui-renderer';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';

import { Pages } from './components/Pages.tsx';
import { platform } from './utils/platform.ts';
import { ThemeContext, type ThemeMode, themes } from './utils/theme.ts';
import { useBackHandler } from './utils/useDismiss.ts';

type Routes = { pages: undefined };

const Stack = createStackNavigator<Routes>();

const PagesScreen = () => {
    const navigation = useNavigation<StackNavigationProp<Routes>>();
    const onAndroidBackPress = useBackHandler();

    useLayoutEffect(() => {
        navigation.setOptions({ onAndroidBackPress });
    }, [navigation, onAndroidBackPress]);

    return <Pages />;
};

export const App = () => {
    const systemScheme = useColorScheme();
    const [mode, setMode] = useState<ThemeMode>('light');
    const isDark = (mode === 'system' ? systemScheme : mode) === 'dark';
    const theme = useMemo(
        () => ({ colors: themes[isDark ? 'dark' : 'light'], isDark, mode, setMode }),
        [isDark, mode],
    );

    useEffect(() => platform.setBars(isDark, false), [isDark]);

    return (
        <ThemeContext value={theme}>
            <NavigationContainer>
                <Stack.Navigator screenOptions={{ headerShown: false }}>
                    <Stack.Screen name='pages' component={PagesScreen} />
                </Stack.Navigator>
            </NavigationContainer>
        </ThemeContext>
    );
};
