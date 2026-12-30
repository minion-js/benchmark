import { Image } from 'nitro-ui-renderer';

import { getImage } from '../utils/images.ts';
import { useTheme } from '../utils/theme.ts';

export const Avatar = ({ file, size }: { file: string; size: number }) => {
    const { colors } = useTheme();

    return (
        <Image
            image={getImage(file)}
            layout={{ width: size, height: size, overflow: 'hidden' }}
            style={{ cornerRadius: size / 2, background: colors.placeholder }}
        />
    );
};
