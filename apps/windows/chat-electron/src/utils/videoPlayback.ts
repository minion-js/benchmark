const REST_MS = 100;
const MINIMUM_VISIBLE = 0.6;

export type VideoHandle = { box: HTMLElement; setPlaying: (isPlaying: boolean) => void };

export type VideoPlayback = ReturnType<typeof createVideoPlayback>;

export const createVideoPlayback = (findArea: () => HTMLElement) => {
    const handles = new Set<VideoHandle>();
    const positions = new Map<number, number>();
    let playing: VideoHandle | null = null;
    // opened by the user, so it goes on while it is visible
    let opened: VideoHandle | null = null;
    let isStopped = false;
    let isFullScreen = false;
    let timer = 0;

    const distanceOf = ({ box }: VideoHandle) => {
        const area = findArea().getBoundingClientRect();
        const { top, bottom, height } = box.getBoundingClientRect();
        const visible = Math.min(bottom, area.bottom) - Math.max(top, area.top);

        if (visible < height * MINIMUM_VISIBLE) return Infinity;

        return Math.abs((top + bottom - area.top - area.bottom) / 2);
    };

    const play = (next: VideoHandle | null) => {
        if (next === playing) return;

        playing?.setPlaying(false);
        playing = next;
        next?.setPlaying(true);
    };

    const choose = () => {
        if (isStopped || isFullScreen) return;
        if (opened) return play(opened);

        let best: VideoHandle | null = null;
        let bestDistance = Infinity;

        for (const handle of handles) {
            const distance = distanceOf(handle);

            if (distance < bestDistance) {
                best = handle;
                bestDistance = distance;
            }
        }

        play(best);
    };

    const handleMove = () => {
        if (isFullScreen) return;
        if (opened && distanceOf(opened) === Infinity) opened = null;
        if (playing && distanceOf(playing) === Infinity) play(null);

        clearTimeout(timer);
        timer = window.setTimeout(choose, REST_MS);
    };

    return {
        positions,
        handleMove,
        register: (handle: VideoHandle) => {
            handles.add(handle);
            handleMove();

            return () => {
                handles.delete(handle);

                if (playing === handle) playing = null;
                if (opened === handle) opened = null;
            };
        },
        setStopped: (value: boolean) => {
            isStopped = value;

            if (value) play(null);
            else handleMove();
        },
        setFullScreen: (handle: VideoHandle | null) => {
            if (handle) {
                opened = handle;
                play(handle);
            }

            isFullScreen = handle !== null;
        },
    };
};
