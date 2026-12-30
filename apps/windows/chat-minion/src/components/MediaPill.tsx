import { View } from 'minion-js';
import type { ReactNode } from 'react';

import { AppText } from './AppText.tsx';

type MediaPillProps = { side: 'left' | 'right'; text: string; children?: ReactNode };

export const MediaPill = ({ side, text, children }: MediaPillProps) => (
    <View
        style={{
            position: 'absolute',
            [side]: 8,
            bottom: 8,
            height: 20,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 8,
            borderRadius: 10,
            backgroundColor: '#00000080',
        }}
    >
        <AppText variant='small' style={{ color: '#FFFFFF' }}>
            {text}
        </AppText>
        {children}
    </View>
);
