import { Image, ScrollView, useMinionApp, useZoomController, View, Zoomable } from 'minion-js';
import { NavigationBar } from 'minion-js/navigation-bar';
import { StatusBar } from 'minion-js/status-bar';
import type { WindowRect } from 'minion-js/window';
import { useEffect, useState } from 'react';

import { mediaUrl, type Photo, type PhotoMessage } from '../utils/data.ts';
import { fit } from '../utils/fit.ts';
import { useDismiss } from '../utils/useDismiss.ts';
import { useMediaArea } from '../utils/useMediaArea.ts';
import { ExpandingMedia } from './ExpandingMedia.tsx';

const ZOOM_DURATION = 250;
const DOUBLE_TAP_SCALE = 2.5;
const MAX_SCALE = 5;

const PhotoPage = ({ photo, current }: { photo: Photo; current: boolean }) => {
    const area = useMediaArea();
    const zoom = useZoomController();

    useEffect(() => {
        if (!current) zoom.reset({ duration: ZOOM_DURATION });
    }, [zoom, current]);

    return (
        <Zoomable
            controller={zoom}
            minScale={1}
            maxScale={MAX_SCALE}
            onDoubleClick={({ x, y }) =>
                zoom.zoomTo(zoom.value.scale > 1 ? 1 : DOUBLE_TAP_SCALE, {
                    focalX: x,
                    focalY: y,
                    duration: ZOOM_DURATION,
                })
            }
            style={{ flex: 1 }}
        >
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Image source={mediaUrl(photo.file)} style={fit(photo, area)} />
            </View>
        </Zoomable>
    );
};

type PhotoViewerProps = {
    photos: PhotoMessage[];
    initialId: number;
    getPlace: (id: number) => WindowRect | null;
    onClosed: () => void;
};

export const PhotoViewer = ({ photos, initialId, getPlace, onClosed }: PhotoViewerProps) => {
    const { width } = useMinionApp().window;
    const [index, setIndex] = useState(() => photos.findIndex(({ id }) => id === initialId));
    const [start] = useState({ offset: index * width, duration: 0 });
    const [origin, setOrigin] = useState(() => getPlace(initialId));
    const [isOpen, setIsOpen] = useState(true);

    const close = () => {
        setOrigin(getPlace(photos[index].id) ?? origin);
        setIsOpen(false);
    };

    useDismiss(close);

    return (
        <ExpandingMedia
            origin={origin}
            media={photos[index].photo}
            open={isOpen}
            onClosed={onClosed}
        >
            <StatusBar style='light' />
            <NavigationBar style='light' />
            <ScrollView
                horizontal
                paging
                showHorizontalIndicator={false}
                scrollTo={start}
                onScroll={({ offsetX }) => setIndex(Math.round(offsetX / width))}
                style={{ flex: 1 }}
            >
                <View style={{ width: photos.length * width }}>
                    {[index - 1, index, index + 1]
                        .filter((page) => photos[page])
                        .map((page) => (
                            <View
                                key={photos[page].id}
                                style={{
                                    position: 'absolute',
                                    left: page * width,
                                    top: 0,
                                    bottom: 0,
                                    width,
                                }}
                            >
                                <PhotoPage
                                    photo={photos[page].photo}
                                    current={isOpen && page === index}
                                />
                            </View>
                        ))}
                </View>
            </ScrollView>
        </ExpandingMedia>
    );
};
