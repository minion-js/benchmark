import { type AnchorHandle, AppState, type WindowRect } from 'minion-js';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';

import type { MountedMessage } from '../components/MessageRow.tsx';
import { CoveredContext } from './covered.ts';

const REST_DELAY = 100;
const VISIBLE_SHARE = 0.6;

const isVisible = (video: WindowRect, area: WindowRect) => {
    const top = Math.max(video.y, area.y);
    const bottom = Math.min(video.y + video.height, area.y + area.height);

    return bottom - top >= video.height * VISIBLE_SHARE;
};

export const useVisibleVideo = (area: AnchorHandle, mounted: Map<number, MountedMessage>) => {
    const [playingId, setPlayingId] = useState<number>();
    const isCovered = useContext(CoveredContext);
    const expandedId = useRef<number>(undefined);
    // the video that came back from full screen plays on until the reader scrolls
    const keptId = useRef<number>(undefined);
    const canPlay = useRef(true);
    const restTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

    const chooseVideo = useCallback(() => {
        if (!canPlay.current || expandedId.current !== undefined) return;

        const areaRect = area.measureInWindow()!;
        const keptRect =
            keptId.current === undefined
                ? null
                : mounted.get(keptId.current)?.anchor.measureInWindow();

        if (keptRect && isVisible(keptRect, areaRect)) {
            setPlayingId(keptId.current);

            return;
        }

        const center = areaRect.y + areaRect.height / 2;
        let nearest: { id: number; distance: number } | undefined;

        for (const [id, { message, anchor }] of mounted) {
            if (message.kind !== 'video') continue;

            const rect = anchor.measureInWindow();

            if (!rect || !isVisible(rect, areaRect)) continue;

            const distance = Math.abs(rect.y + rect.height / 2 - center);

            if (!nearest || distance < nearest.distance) nearest = { id, distance };
        }

        setPlayingId(nearest?.id);
    }, [area, mounted]);

    const restart = useCallback(() => {
        clearTimeout(restTimer.current);
        restTimer.current = setTimeout(chooseVideo, REST_DELAY);
    }, [chooseVideo]);

    const handleMove = useCallback(() => {
        restart();

        if (expandedId.current !== undefined) return;

        setPlayingId((id) => {
            const rect = id === undefined ? null : mounted.get(id)?.anchor.measureInWindow();

            return rect && isVisible(rect, area.measureInWindow()!) ? id : undefined;
        });
    }, [area, mounted, restart]);

    useEffect(() => {
        const update = (state = AppState.currentState) => {
            canPlay.current = state === 'active' && !isCovered;

            if (canPlay.current) restart();
            else setPlayingId(undefined);
        };

        const subscription = AppState.addEventListener('change', update);

        update();

        return () => {
            subscription.remove();
            clearTimeout(restTimer.current);
        };
    }, [isCovered, restart]);

    const expand = useCallback((id: number) => {
        expandedId.current = id;
        setPlayingId(id);
    }, []);

    const collapse = useCallback(() => {
        keptId.current = expandedId.current;
        expandedId.current = undefined;
        restart();
    }, [restart]);

    const handleWheel = useCallback(() => {
        keptId.current = undefined;
    }, []);

    return { playingId, handleMove, handleWheel, expand, collapse };
};
