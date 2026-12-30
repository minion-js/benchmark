import { View } from 'nitro-ui-renderer';

import { useTheme } from '../utils/theme.ts';
import { Touchable } from './Touchable.tsx';

export const Track = ({
    value,
    onChange,
}: {
    value: number;
    onChange: (value: number) => void;
}) => {
    const { colors } = useTheme();

    return (
        <Touchable
            onPress={(view, tap) => onChange(tap.location(view).x / view.getFrame().width)}
            layout={{ flex: 1, height: 40, justifyContent: 'center' }}
        >
            <View layout={{ height: 4 }} style={{ cornerRadius: 2, background: '#FFFFFF4D' }}>
                <View
                    layout={{ width: `${value * 100}%`, height: 4 }}
                    style={{ cornerRadius: 2, background: colors.accent }}
                />
            </View>
        </Touchable>
    );
};
