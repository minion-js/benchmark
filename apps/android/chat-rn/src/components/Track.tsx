import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '../utils/theme';

type TrackProps = {
    label: string;
    value: number;
    onChange: (value: number) => void;
};

export const Track = ({ label, value, onChange }: TrackProps) => {
    const { colors } = useTheme();
    const [trackWidth, setTrackWidth] = useState(1);

    return (
        <Pressable
            accessibilityRole='adjustable'
            accessibilityLabel={label}
            onLayout={({ nativeEvent }) => setTrackWidth(nativeEvent.layout.width)}
            onPress={({ nativeEvent }) => onChange(nativeEvent.locationX / trackWidth)}
            style={{ flex: 1, height: 40, justifyContent: 'center' }}
        >
            <View
                pointerEvents='none'
                style={{ height: 4, borderRadius: 2, backgroundColor: '#FFFFFF4D' }}
            >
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
