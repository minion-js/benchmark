import { useTheme } from '../utils/theme';
import { MediaImage } from './MediaImage';

export const Avatar = ({ file, size }: { file: string; size: number }) => {
    const { colors } = useTheme();

    return (
        <MediaImage
            file={file}
            style={{
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: colors.placeholder,
            }}
        />
    );
};
