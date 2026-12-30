import { useEffect, useEffectEvent } from 'react';
import { BackHandler } from 'react-native';

export const useDismiss = (handler: () => void, enabled = true) => {
    const handleBack = useEffectEvent(handler);

    useEffect(() => {
        if (!enabled) return;

        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            handleBack();

            return true;
        });

        return () => subscription.remove();
    }, [enabled]);
};
