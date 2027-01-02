import type { AnchorHandle } from 'minion-js';
import { appState, AppStatus } from 'minion-js/app-state';
import type { WindowRect } from 'minion-js/window';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { MountedMessage } from '../components/MessageRow.tsx';

const REST_DELAY = 100;
const VISIBLE_SHARE = 0.6;
// how far a video may leave the area before its player goes, as far as Flutter keeps rows
const LOADED_MARGIN = 250;

const isVisible = (video: WindowRect, area: WindowRect) => {
    const top = Math.max(video.y, area.y);
    const bottom = Math.min(video.y + video.height, area.y + area.height);

    return bottom - top >= video.height * VISIBLE_SHARE;
};

const isNear = (video: WindowRect, area: WindowRect) =>
    video.y + video.height > area.y - LOADED_MARGIN &&
    video.y < area.y + area.height + LOADED_MARGIN;

export const useVisibleVideo = (
    area: AnchorHandle,
    mounted: Map<number, MountedMessage>,
    covered: boolean,
) => {
    const [playingId, setPlayingId] = useState<number>();
    const [loadedIds, setLoadedIds] = useState<number[]>([]);
    const expandedId = useRef<number>(undefined);
    // the video that came back from full screen plays on until it is out of view
    const keptId = useRef<number>(undefined);
    const canPlay = useRef(true);
    const restTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

    if (playingId !== undefined && !loadedIds.includes(playingId)) {
        setLoadedIds([...loadedIds, playingId]);
    }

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

        keptId.current = undefined;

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

            if (rect && isVisible(rect, area.measureInWindow()!)) return id;

            keptId.current = undefined;

            return undefined;
        });

        const areaRect = area.measureInWindow()!;

        setLoadedIds((ids) => {
            const nearIds = ids.filter((id) => {
                const rect = mounted.get(id)?.anchor.measureInWindow();

                return rect && isNear(rect, areaRect);
            });

            return nearIds.length === ids.length ? ids : nearIds;
        });
    }, [area, mounted, restart]);

    useEffect(() => {
        const update = (state = appState.status) => {
            canPlay.current = state === AppStatus.Active && !covered;

            if (canPlay.current) restart();
            else setPlayingId(undefined);
        };

        const stopListening = appState.on('change', update);

        update();

        return () => {
            stopListening();
            clearTimeout(restTimer.current);
        };
    }, [covered, restart]);

    const expand = useCallback((id: number) => {
        expandedId.current = id;
        setPlayingId(id);
    }, []);

    const collapse = useCallback(() => {
        keptId.current = expandedId.current;
        expandedId.current = undefined;
        restart();
    }, [restart]);

    return { playingId, loadedIds, handleMove, expand, collapse };
};
