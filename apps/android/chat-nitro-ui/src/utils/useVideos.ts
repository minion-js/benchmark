import { MediaPlayer } from 'app-chatkit';
import { Application, type ViewRef } from 'nitro-ui-renderer';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

import type { MountedMessages } from './conversation.ts';
import { mediaUrl, type VideoMessage } from './data.ts';
import { getPlace } from './getPlace.ts';
import { getVisibleHeight, VISIBLE_SHARE } from './getVisibleHeight.ts';

const REST_DELAY = 100;

// plays the video nearest to the centre, at most one, when the list rests
export const useVideos = (area: RefObject<ViewRef | null>, mounted: MountedMessages) => {
    const [players, setPlayers] = useState<ReadonlyMap<number, MediaPlayer>>(new Map());
    const [expandedId, setExpandedId] = useState<number>();
    const loaded = useRef(new Map<number, MediaPlayer>());
    // the seconds at which released videos stopped, for rows that come back
    const positions = useRef(new Map<number, number>());
    const playing = useRef<number>(undefined);
    const expanded = useRef<number>(undefined);
    // the video that came back from full screen plays on until it is out of view
    const kept = useRef<number>(undefined);
    const restTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

    const getVisible = useCallback(
        (id: number) => {
            const place = getPlace(mounted, id);

            return place ? getVisibleHeight(place, area.current!.getFrameInWindow()) : 0;
        },
        [area, mounted],
    );

    const isVisible = useCallback(
        (id: number) => {
            const height = getPlace(mounted, id)?.height;

            return height !== undefined && getVisible(id) >= height * VISIBLE_SHARE;
        },
        [mounted, getVisible],
    );

    const play = useCallback((message: VideoMessage | undefined) => {
        const previous = playing.current;

        if (previous === message?.id) return;

        if (previous !== undefined) loaded.current.get(previous)?.pause();

        playing.current = message?.id;

        if (!message) return;

        const { id, video } = message;
        let player = loaded.current.get(id);

        if (!player) {
            player = new MediaPlayer(mediaUrl(video.file), true, 0);
            player.seekTo(positions.current.get(id) ?? 0);
            loaded.current.set(id, player);
            setPlayers(new Map(loaded.current));
        }

        player.play();
    }, []);

    const chooseVideo = useCallback(() => {
        if (Application.state !== 'active' || expanded.current !== undefined) return;

        if (kept.current !== undefined && !isVisible(kept.current)) kept.current = undefined;

        const areaPlace = area.current!.getFrameInWindow();
        const center = areaPlace.y + areaPlace.height / 2;
        let nearest: { message: VideoMessage; distance: number } | undefined;

        for (const [id, { message }] of mounted) {
            if (message.kind !== 'video' || !isVisible(id)) continue;

            const { y, height } = getPlace(mounted, id)!;
            const distance = id === kept.current ? -1 : Math.abs(y + height / 2 - center);

            if (!nearest || distance < nearest.distance) nearest = { message, distance };
        }

        play(nearest?.message);
    }, [area, mounted, isVisible, play]);

    const restart = useCallback(() => {
        clearTimeout(restTimer.current);
        restTimer.current = setTimeout(chooseVideo, REST_DELAY);
    }, [chooseVideo]);

    const handleMove = useCallback(() => {
        restart();

        if (expanded.current !== undefined) return;

        if (playing.current !== undefined && !isVisible(playing.current)) {
            kept.current = undefined;
            play(undefined);
        }

        const hidden = [...loaded.current].filter(([id]) => getVisible(id) === 0);

        if (!hidden.length) return;

        for (const [id, player] of hidden) {
            positions.current.set(id, player.position);
            player.release();
            loaded.current.delete(id);
        }

        setPlayers(new Map(loaded.current));
    }, [restart, isVisible, getVisible, play]);

    useEffect(() => {
        const subscription = Application.addOnStateChangedListener((state) => {
            if (state === 'active') {
                restart();

                return;
            }

            const player = loaded.current.get(playing.current!);

            player?.pause();

            if (expanded.current === undefined) playing.current = undefined;
        });

        return () => subscription.remove();
    }, [restart]);

    useEffect(() => {
        const released = loaded.current;

        return () => {
            clearTimeout(restTimer.current);
            released.forEach((player) => player.release());
        };
    }, []);

    const expand = useCallback(
        (message: VideoMessage) => {
            expanded.current = message.id;
            play(message);
            setExpandedId(message.id);
        },
        [play],
    );

    const collapse = useCallback(() => {
        kept.current = expanded.current;
        expanded.current = undefined;
        loaded.current.get(kept.current!)!.play();
        setExpandedId(undefined);
        restart();
    }, [restart]);

    return { players, expandedId, handleMove, expand, collapse };
};
