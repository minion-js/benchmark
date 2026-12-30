import type { ImgHTMLAttributes } from 'react';

import { mediaUrl } from '../utils/data';
import { rememberImage } from '../utils/imageCache';

type Props = { file: string } & Pick<
    ImgHTMLAttributes<HTMLImageElement>,
    'className' | 'width' | 'height' | 'decoding'
>;

const attach = (image: HTMLImageElement) => () => {
    // cancels a request that still runs
    if (!image.complete) image.removeAttribute('src');
};

export const RemoteImage = ({ file, className = '', ...rest }: Props) => (
    <img
        {...rest}
        ref={attach}
        className={`image ${className}`}
        src={mediaUrl(file)}
        alt=""
        draggable={false}
        onLoad={(event) => rememberImage(event.currentTarget)}
    />
);
