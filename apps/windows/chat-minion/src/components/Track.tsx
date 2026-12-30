import { Pressable, View } from 'minion-js';
import { useState } from 'react';

import { useTheme } from '../utils/theme.ts';

type TrackProps = {
    label: string;
    value: number;
    width?: number;
    onChange: (value: number) => void;
};

export const Track = ({ label, value, width, onChange }: TrackProps) => {
    const { colors } = useTheme();
    const [trackWidth, setTrackWidth] = useState(1);

    return (
        <Pressable
            accessibilityRole='adjustable'
            accessibilityLabel={label}
            onLayout={({ nativeEvent }) => setTrackWidth(nativeEvent.layout.width)}
            onPress={({ x }) => onChange(x / trackWidth)}
            style={[{ height: 40, justifyContent: 'center' }, width ? { width } : { flex: 1 }]}
        >
            <View style={{ height: 4, borderRadius: 2, backgroundColor: '#FFFFFF4D' }}>
                <View
                    style={{
                        width: `${value * 100}%`,
                        height: 4,
                        borderRadius: 2,
                        backgroundColor: colors.accent,
                    }}
                />
            </View>
        </Pressable>
    );
};
