import { Image } from 'nitro-ui-renderer';
import type { ImageLoader } from 'nitro-ui-renderer/hybrids';

import { useTheme } from '../utils/theme.ts';
import { Touchable } from './Touchable.tsx';

type IconButtonProps = { icon: ImageLoader; color?: string; onPress: () => void };

export const IconButton = ({ icon, color, onPress }: IconButtonProps) => {
    const { colors } = useTheme();

    return (
        <Touchable
            onPress={onPress}
            layout={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
        >
            <Image
                image={icon}
                layout={{ width: 20, height: 20 }}
                style={{ tintColor: color ?? colors.muted }}
            />
        </Touchable>
    );
};
