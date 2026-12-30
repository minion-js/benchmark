import { Image, type ImageProps } from 'react-native';

import { mediaUrl } from '../utils/data';

type MediaImageProps = Omit<ImageProps, 'source'> & { file: string };

export const MediaImage = ({ file, ...props }: MediaImageProps) => (
    // the key keeps the picture of another message out of a recycled row
    <Image
        key={file}
        source={{ uri: mediaUrl(file) }}
        resizeMethod='resize'
        fadeDuration={0}
        {...props}
    />
);
