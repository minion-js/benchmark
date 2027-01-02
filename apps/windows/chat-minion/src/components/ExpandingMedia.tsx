import { Overlay, useMinionApp, View } from 'minion-js';
import { animatedStyle, interpolate, useSharedValue, withTiming } from 'minion-js/motion';
import type { WindowRect } from 'minion-js/window';
import { type ReactNode, useEffect, useState } from 'react';

import { fit } from '../utils/fit.ts';
import { EASING, EXPAND_DURATION } from '../utils/motion.ts';
import { useMediaArea } from '../utils/useMediaArea.ts';

type ExpandingMediaProps = {
    // null: the media has no place on screen, it only fades
    origin: WindowRect | null;
    media: { width: number; height: number };
    open: boolean;
    onClosed: () => void;
    controls?: ReactNode;
    children: ReactNode;
};

const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 } as const;

export const ExpandingMedia = ({
    origin,
    media,
    open,
    onClosed,
    controls,
    children,
}: ExpandingMediaProps) => {
    const { window } = useMinionApp();
    const progress = useSharedValue(0);
    const { width, height } = fit(media, useMediaArea());
    const left = (window.width - width) / 2;
    const top = (window.height - height) / 2;
    const [hasArrived, setHasArrived] = useState(false);

    useEffect(() => {
        progress.value = withTiming(open ? 1 : 0, {
            duration: EXPAND_DURATION,
            easing: EASING,
            onEnd: (finished) => {
                if (!finished) return;

                if (open) setHasArrived(true);
                else onClosed();
            },
        });
    }, [open]);

    const between = (start: number, end: number) => interpolate(progress, [0, 1], [start, end]);

    // lets views of Android, such as a video, move with it
    const options = { inputSafe: true };
    const motion = origin
        ? animatedStyle(
              {
                  translateX: between(origin.x + origin.width / 2 - window.width / 2, 0),
                  translateY: between(origin.y + origin.height / 2 - window.height / 2, 0),
                  scale: between(origin.width / width, 1),
              },
              options,
          )
        : animatedStyle({ opacity: progress }, options);

    const isMoving = !(open && hasArrived);

    return (
        <Overlay>
            <View
                style={[FILL, { backgroundColor: '#000000' }, animatedStyle({ opacity: progress })]}
            />
            {/* a moving view hides the videos beneath its box, so the box is only the media */}
            <View
                style={
                    isMoving ? [{ position: 'absolute', left, top, width, height }, motion] : FILL
                }
            >
                <View
                    style={{
                        position: 'absolute',
                        left: isMoving ? -left : 0,
                        top: isMoving ? -top : 0,
                        width: window.width,
                        height: window.height,
                    }}
                >
                    {children}
                </View>
            </View>
            {controls}
        </Overlay>
    );
};
