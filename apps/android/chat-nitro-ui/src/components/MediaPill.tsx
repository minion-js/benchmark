import { View } from 'nitro-ui-renderer';
import type { ReactNode } from 'react';

import { AppText } from './AppText.tsx';

type MediaPillProps = { side: 'left' | 'right'; text: string; children?: ReactNode };

export const MediaPill = ({ side, text, children }: MediaPillProps) => (
    <View
        layout={{
            position: 'absolute',
            [side]: 8,
            bottom: 8,
            height: 20,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 8,
        }}
        style={{ cornerRadius: 10, background: '#00000080' }}
    >
        <AppText variant='small' text={text} color='#FFFFFF' />
        {children}
    </View>
);
