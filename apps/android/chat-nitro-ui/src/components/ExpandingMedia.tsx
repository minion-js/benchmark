import { View, type ViewRef } from 'nitro-ui-renderer';
import { type ReactNode, useEffect, useRef } from 'react';

import { fit } from '../utils/fit.ts';
import { FILL } from '../utils/metrics.ts';
import { EXPAND_DURATION, runMotion } from '../utils/motion.ts';
import { useWindowSize } from '../utils/useWindowSize.ts';

export type Place = { x: number; y: number; width: number; height: number };

type ExpandingMediaProps = {
    // undefined: the media has no place on screen, it only fades
    origin: Place | undefined;
    media: { width: number; height: number };
    open: boolean;
    onClosed: () => void;
    controls?: ReactNode;
    children: ReactNode;
};

export const ExpandingMedia = ({
    origin,
    media,
    open,
    onClosed,
    controls,
    children,
}: ExpandingMediaProps) => {
    const window = useWindowSize();
    const backdrop = useRef<ViewRef>(null);
    const content = useRef<ViewRef>(null);
    const position = useRef(0);

    useEffect(() => {
        const start = position.current;
        const end = open ? 1 : 0;
        const { width } = fit(media, window);

        return runMotion({
            duration: EXPAND_DURATION,
            onFrame: (progress) => {
                const place = start + (end - start) * progress;
                const view = content.current!;

                position.current = place;
                backdrop.current!.opacity = place;

                if (!origin) {
                    view.opacity = place;

                    return;
                }

                const left = 1 - place;
                const scale = place + (origin.width / width) * left;

                view.setTranslation(
                    (origin.x + origin.width / 2 - window.width / 2) * left,
                    (origin.y + origin.height / 2 - window.height / 2) * left,
                    0,
                );
                view.setScale(scale, scale, 1);
            },
            onEnd: open ? undefined : onClosed,
        });
    }, [open]);

    return (
        <View layout={FILL}>
            <View ref={backdrop} layout={FILL} style={{ background: '#000000', opacity: 0 }} />
            <View ref={content} layout={FILL}>
                {children}
            </View>
            {controls}
        </View>
    );
};
