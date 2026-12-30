import { Image } from 'minion-js';

import { mediaUrl } from '../utils/data.ts';
import { useTheme } from '../utils/theme.ts';

export const Avatar = ({ file, size }: { file: string; size: number }) => {
    const { colors } = useTheme();

    return (
        <Image
            source={mediaUrl(file)}
            style={{
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: colors.placeholder,
            }}
        />
    );
};
