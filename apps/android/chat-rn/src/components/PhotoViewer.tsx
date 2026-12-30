import { useState } from 'react';
import { View } from 'react-native';
import {
    GestureDetector,
    usePanGesture,
    usePinchGesture,
    useSimultaneousGestures,
    useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
    clamp,
    type SharedValue,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { useSafeAreaFrame } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import type { Photo, PhotoMessage } from '../utils/data';
import { fit } from '../utils/fit';
import { FILL, type Rect } from '../utils/layout';
import { MEDIA_SIZE } from '../utils/metrics';
import { EASING } from '../utils/motion';
import { useDismiss } from '../utils/useDismiss';
import { ExpandingMedia } from './ExpandingMedia';
import { MediaImage } from './MediaImage';
import { OverlayBars } from './OverlayBars';

const PAGE_TIMING = { duration: 300, easing: EASING };
const ZOOM_TIMING = { duration: 250, easing: EASING };
const DOUBLE_TAP_SCALE = 2.5;
const MAX_SCALE = 5;
const FLING_VELOCITY = 500;

type Zoom = { scale: SharedValue<number>; x: SharedValue<number>; y: SharedValue<number> };

type PhotoPageProps = { photo: Photo; zoom: Zoom | undefined; isZoomed: boolean };

const PhotoPage = ({ photo, zoom, isZoomed }: PhotoPageProps) => {
    const window = useSafeAreaFrame();
    const size = fit(photo, window);
    const bubble = fit(photo, MEDIA_SIZE);
    const style = useAnimatedStyle(() => ({
        transform: [
            { translateX: zoom?.x.value ?? 0 },
            { translateY: zoom?.y.value ?? 0 },
            { scale: zoom?.scale.value ?? 1 },
        ],
    }));

    return (
        <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, style]}>
            {/* the picture of the list, until the larger one is decoded */}
            <MediaImage
                file={photo.file}
                style={{
                    ...bubble,
                    position: 'absolute',
                    transform: [{ scale: size.width / bubble.width }],
                }}
            />
            <View style={size}>
                <MediaImage file={photo.file} style={FILL} />
                {isZoomed && <MediaImage file={photo.file} resizeMethod='none' style={FILL} />}
            </View>
        </Animated.View>
    );
};

type PhotoViewerProps = {
    photos: PhotoMessage[];
    initialId: number;
    initialPlace: Rect;
    getPlace: (id: number) => Promise<Rect | undefined>;
    onClosed: () => void;
};

export const PhotoViewer = ({
    photos,
    initialId,
    initialPlace,
    getPlace,
    onClosed,
}: PhotoViewerProps) => {
    const window = useSafeAreaFrame();
    const [index, setIndex] = useState(() => photos.findIndex(({ id }) => id === initialId));
    const [origin, setOrigin] = useState(initialPlace);
    const [isOpen, setIsOpen] = useState(true);
    const [isZoomed, setIsZoomed] = useState(false);
    const offset = useSharedValue(-index * window.width);
    const start = useSharedValue({ offset: 0, x: 0, y: 0, scale: 1 });
    const scale = useSharedValue(1);
    const x = useSharedValue(0);
    const y = useSharedValue(0);
    const { photo } = photos[index];
    const size = fit(photo, window);

    const getLimits = (zoom: number) => {
        'worklet';

        return {
            x: Math.max(0, (size.width * zoom - window.width) / 2),
            y: Math.max(0, (size.height * zoom - window.height) / 2),
        };
    };

    const zoomTo = (target: number, focalX: number, focalY: number) => {
        'worklet';

        const limits = getLimits(target);
        const ratio = target / scale.value;

        scale.value = withTiming(target, ZOOM_TIMING);
        x.value = withTiming(
            clamp(focalX - (focalX - x.value) * ratio, -limits.x, limits.x),
            ZOOM_TIMING,
        );
        y.value = withTiming(
            clamp(focalY - (focalY - y.value) * ratio, -limits.y, limits.y),
            ZOOM_TIMING,
        );
        scheduleOnRN(setIsZoomed, target > 1);
    };

    const pan = usePanGesture({
        maxPointers: 1,
        onActivate: () => {
            start.value = { offset: offset.value, x: x.value, y: y.value, scale: scale.value };
        },
        onUpdate: ({ translationX, translationY }) => {
            if (scale.value > 1) {
                const limits = getLimits(scale.value);

                x.value = clamp(start.value.x + translationX, -limits.x, limits.x);
                y.value = clamp(start.value.y + translationY, -limits.y, limits.y);

                return;
            }

            offset.value = clamp(
                start.value.offset + translationX,
                (1 - photos.length) * window.width,
                0,
            );
        },
        onDeactivate: ({ velocityX }) => {
            if (scale.value > 1) return;

            const position = -offset.value / window.width;
            const isFling = Math.abs(velocityX) > FLING_VELOCITY;
            const next = isFling
                ? index - Math.sign(velocityX)
                : clamp(Math.round(position), index - 1, index + 1);
            const page = clamp(next, 0, photos.length - 1);

            offset.value = withTiming(-page * window.width, PAGE_TIMING);
            scheduleOnRN(setIndex, page);
        },
    });

    const pinch = usePinchGesture({
        onActivate: () => {
            start.value = { offset: offset.value, x: x.value, y: y.value, scale: scale.value };
            scheduleOnRN(setIsZoomed, true);
        },
        onUpdate: (event) => {
            const next = clamp(start.value.scale * event.scale, 1, MAX_SCALE);
            const ratio = next / start.value.scale;
            const limits = getLimits(next);
            const focalX = event.focalX - window.width / 2;
            const focalY = event.focalY - window.height / 2;

            scale.value = next;
            x.value = clamp(focalX - (focalX - start.value.x) * ratio, -limits.x, limits.x);
            y.value = clamp(focalY - (focalY - start.value.y) * ratio, -limits.y, limits.y);
        },
        onDeactivate: () => {
            scheduleOnRN(setIsZoomed, scale.value > 1);
        },
    });

    const doubleTap = useTapGesture({
        numberOfTaps: 2,
        onActivate: (event) =>
            zoomTo(
                scale.value > 1 ? 1 : DOUBLE_TAP_SCALE,
                event.x - window.width / 2,
                event.y - window.height / 2,
            ),
    });

    const gesture = useSimultaneousGestures(pan, pinch, doubleTap);
    const stripStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

    const close = async () => {
        zoomTo(1, 0, 0);
        setOrigin((await getPlace(photos[index].id)) ?? origin);
        setIsOpen(false);
    };

    useDismiss(() => void close());

    return (
        <ExpandingMedia origin={origin} media={photo} isOpen={isOpen} onClosed={onClosed}>
            <OverlayBars />
            <GestureDetector gesture={gesture}>
                <View collapsable={false} accessibilityLabel='Photo viewer' style={FILL}>
                    <Animated.View style={[{ flex: 1 }, stripStyle]}>
                        {[index - 1, index, index + 1]
                            .filter((page) => photos[page])
                            .map((page) => (
                                <View
                                    key={photos[page].id}
                                    style={{
                                        position: 'absolute',
                                        left: page * window.width,
                                        top: 0,
                                        bottom: 0,
                                        width: window.width,
                                    }}
                                >
                                    <PhotoPage
                                        photo={photos[page].photo}
                                        zoom={page === index ? { scale, x, y } : undefined}
                                        isZoomed={isZoomed && page === index}
                                    />
                                </View>
                            ))}
                    </Animated.View>
                </View>
            </GestureDetector>
        </ExpandingMedia>
    );
};
