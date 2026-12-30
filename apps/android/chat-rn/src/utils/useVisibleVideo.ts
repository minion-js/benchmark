import type { FlashListRef } from '@shopify/flash-list';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { Message } from './data';
import { fit } from './fit';
import { MEDIA_SIZE } from './metrics';

const REST_DELAY = 100;
const VISIBLE_SHARE = 0.6;

type VisibleVideoOptions = {
    list: RefObject<FlashListRef<Message> | null>;
    messages: Message[];
    // the height of the list that nothing covers
    getAreaHeight: () => number;
};

export const useVisibleVideo = ({ list, messages, getAreaHeight }: VisibleVideoOptions) => {
    const [playingId, setPlayingId] = useState<number>();
    const expandedId = useRef<number>(undefined);
    // the video that came back from full screen plays on until it is out of view
    const keptId = useRef<number>(undefined);
    const isActive = useRef(true);
    const restTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

    // the distance between the centres of a video and the area, or nothing if it is out of view
    const getDistance = useCallback(
        (index: number) => {
            const message = messages[index];
            const row = list.current?.getLayout(index);

            if (message?.kind !== 'video' || !row) return;

            const { height } = fit(message.video, MEDIA_SIZE);
            const areaHeight = getAreaHeight();
            // a video ends where its row ends
            const bottom = row.y + row.height - list.current!.getAbsoluteLastScrollOffset();
            const top = bottom - height;
            const visibleHeight = Math.min(bottom, areaHeight) - Math.max(top, 0);

            if (visibleHeight < height * VISIBLE_SHARE) return;

            return Math.abs((top + bottom) / 2 - areaHeight / 2);
        },
        [list, messages, getAreaHeight],
    );

    const isVisible = useCallback(
        (id: number) =>
            getDistance(messages.findIndex((message) => message.id === id)) !== undefined,
        [messages, getDistance],
    );

    const chooseVideo = useCallback(() => {
        if (!isActive.current || expandedId.current !== undefined || !list.current) return;

        if (keptId.current !== undefined && isVisible(keptId.current)) {
            setPlayingId(keptId.current);

            return;
        }

        keptId.current = undefined;

        const { startIndex, endIndex } = list.current.computeVisibleIndices();
        let nearest: { id: number; distance: number } | undefined;

        for (let i = startIndex; i <= endIndex; i++) {
            const distance = getDistance(i);

            if (distance === undefined) continue;
            if (!nearest || distance < nearest.distance) nearest = { id: messages[i].id, distance };
        }

        setPlayingId(nearest?.id);
    }, [list, messages, getDistance, isVisible]);

    const latestChoose = useRef(chooseVideo);

    useEffect(() => {
        latestChoose.current = chooseVideo;
    }, [chooseVideo]);

    const restart = useCallback(() => {
        clearTimeout(restTimer.current);
        restTimer.current = setTimeout(() => latestChoose.current(), REST_DELAY);
    }, []);

    const handleMove = useCallback(() => {
        restart();

        if (expandedId.current !== undefined) return;

        setPlayingId((id) => {
            if (id === undefined || isVisible(id)) return id;

            keptId.current = undefined;

            return undefined;
        });
    }, [isVisible, restart]);

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => {
            isActive.current = state === 'active';

            if (isActive.current) restart();
            else setPlayingId(undefined);
        });

        return () => {
            subscription.remove();
            clearTimeout(restTimer.current);
        };
    }, [restart]);

    const expand = useCallback((id: number) => {
        expandedId.current = id;
        setPlayingId(id);
    }, []);

    const collapse = useCallback(() => {
        keptId.current = expandedId.current;
        expandedId.current = undefined;
        restart();
    }, [restart]);

    return { playingId, handleMove, expand, collapse };
};
