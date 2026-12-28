import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AnimationCurve, createListDataSource, GestureRecognizerState, Image, List,
    PanGestureRecognizer, TapGestureRecognizer, Text, useRootContext, useSafeAreaInsets, View,
    type Animator, type ListRenderers, type ScrollEvent, type ViewRef,
} from 'nitro-ui-renderer';
import { ImageLoader } from 'nitro-ui-renderer/hybrids';

type Photo = { id: string; thumb: string; full: string; label: string };
type Box = ReturnType<ViewRef['getFrame']>;
type Selection = { photo: Photo; tile: Box; started: number };
type Collection = {
    items: { data: { nasa_id: string; title?: string }[]; links?: { href: string }[] }[];
    links?: { rel: string }[];
};

const pageSize = 36;
const padding = 12;
const gap = 5;
const accent = '#196762';
const ink = '#182625';
const fill = { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 } as const;
const mark = (message: string) => console.info('BENCH_ALBUM_' + message);
const elapsed = (start: number) => (performance.now() - start).toFixed(2);
const photoLoader = (url: string) => new ImageLoader(async () => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Photo request failed (${response.status})`);
    return response.arrayBuffer();
});

function useTap(onTap: (view: ViewRef) => void, taps = 1) {
    const action = useRef(onTap);
    action.current = onTap;
    return useMemo(() => {
        const tap = new TapGestureRecognizer();
        tap.numberOfTapsRequired = taps;
        tap.onTap = (_, view) => action.current(view as ViewRef);
        return [tap];
    }, [taps]);
}

function Action({ label, press }: { label: string; press: () => void }) {
    return (
        <View layout={{ height: 40, paddingHorizontal: 14, justifyContent: 'center' }}
            style={{ background: accent, cornerRadius: 20 }} gestureRecognizers={useTap(press)}>
            <Text fontSize={14} fontWeight="semibold" color="#ffffff" text={label} />
        </View>
    );
}

const Tile = memo(function Tile({ photo, side, open }: {
    photo: Photo; side: number; open: (photo: Photo, tile: Box) => void;
}) {
    const loader = useMemo(() => photoLoader(photo.thumb), [photo.thumb]);
    const gestures = useTap(view => open(photo, view.getFrameInWindow()));
    return (
        <View layout={{ width: side, height: side }} style={{ background: '#dce6e3' }} gestureRecognizers={gestures}>
            <Image layout={fill} image={loader} recyclingKey={photo.id} isUserInteractionEnabled={false} />
        </View>
    );
});

function Viewer({ selection, width, height, inset, bench, done }: {
    selection: Selection; width: number; height: number; inset: number; bench: boolean; done: () => void;
}) {
    const { photo, tile, started } = selection;
    const thumb = useMemo(() => photoLoader(photo.thumb), [photo.thumb]);
    const full = useMemo(() => photoLoader(photo.full), [photo.full]);
    const backdrop = useRef<ViewRef>(null);
    const transition = useRef<ViewRef>(null);
    const content = useRef<ViewRef>(null);
    const toolbar = useRef<ViewRef>(null);
    const animations = useRef<Animator[]>([]);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const busy = useRef(false);
    const closing = useRef(false);
    const [interactive, setInteractive] = useState(false);
    const [zoom, setZoom] = useState(1);
    const side = Math.min(width, height);
    const dx = tile.x + tile.width / 2 - width / 2;
    const dy = tile.y + tile.height / 2 - height / 2;
    const ratio = tile.width / side;

    const animate = (ms: number, views: [ViewRef | null, (view: ViewRef) => void][], finish: () => void) => {
        if (timer.current !== undefined) clearTimeout(timer.current);
        for (const animation of animations.current) animation.stopAnimation(true);
        animations.current = views.flatMap(([view, update]) => {
            if (!view) return [];
            const animator = view.animate(ms / 1000, AnimationCurve.EaseOut, () => update(view));
            animator.startAnimation();
            return [animator];
        });
        timer.current = setTimeout(() => {
            timer.current = undefined;
            animations.current = [];
            finish();
        }, ms);
    };

    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            animate(300, [[backdrop.current, view => { view.opacity = 1; }],
                [toolbar.current, view => { view.opacity = 1; }],
                [transition.current, view => {
                    view.setTranslation(0, 0, 0);
                    view.setScale(1, 1, 1);
                }]], () => {
                setInteractive(true);
                if (bench) mark('OPEN_END ms=' + elapsed(started));
            });
        });
        return () => {
            cancelAnimationFrame(frame);
            if (timer.current !== undefined) clearTimeout(timer.current);
            for (const animation of animations.current) animation.stopAnimation(true);
        };
    }, [bench, started]);

    const close = () => {
        if (closing.current || !interactive) return;
        closing.current = true;
        const start = performance.now();
        if (bench) mark('CLOSE_BEGIN');
        setInteractive(false);
        animate(300, [[backdrop.current, view => { view.opacity = 0; }],
            [toolbar.current, view => { view.opacity = 0; }],
            [transition.current, view => {
                view.setTranslation(dx, dy, 0);
                view.setScale(ratio, ratio, 1);
            }]], () => {
            if (bench) mark('CLOSE_END ms=' + elapsed(start));
            done();
        });
    };

    const toggleZoom = () => {
        if (!interactive || busy.current || closing.current) return;
        busy.current = true;
        const start = performance.now();
        const target = zoom < 1.25 ? 2 : 1;
        if (bench) mark('ZOOM_BEGIN');
        animate(220, [[content.current, view => {
            view.setTranslation(0, 0, 0);
            view.setScale(target, target, 1);
        }]], () => {
            setZoom(target);
            busy.current = false;
            if (bench) mark('ZOOM_END ms=' + elapsed(start) + ' scale=' + target.toFixed(2));
        });
    };
    const doubleTap = useTap(toggleZoom, 2);
    const pan = useMemo(() => {
        const recognizer = new PanGestureRecognizer();
        let origin = { x: 0, y: 0 };
        recognizer.maximumNumberOfTouches = 1;
        recognizer.gestureRecognizerShouldBegin = () => zoom > 1 && !busy.current;
        recognizer.onPan = (gesture, view) => {
            const photoView = content.current;
            if (!photoView || busy.current) return;
            if (gesture.state === GestureRecognizerState.Began) origin = photoView.translation;
            if (gesture.state !== GestureRecognizerState.Changed) return;
            const shift = gesture.translation(view);
            const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
            photoView.setTranslation(clamp(origin.x + shift.x, width * (zoom - 1) / 2),
                clamp(origin.y + shift.y, height * (zoom - 1) / 2), 0);
        };
        return [recognizer, ...doubleTap];
    }, [width, height, zoom, doubleTap]);

    return (
        <View layout={fill}>
            <View ref={backdrop} layout={fill} style={{ background: '#0e1516', opacity: 0 }} />
            <View ref={transition} layout={{ position: 'absolute', left: (width - side) / 2, top: (height - side) / 2, width: side, height: side }}
                style={{ translateX: dx, translateY: dy, scale: ratio }}>
                <Image layout={fill} image={thumb} />
            </View>
            {interactive && <View layout={{ ...fill, overflow: 'hidden' }} gestureRecognizers={pan}>
                <View ref={content} layout={fill} style={{ background: '#0e1516' }} isUserInteractionEnabled={false}>
                    <Image layout={fill} image={thumb} resizeMode="contain" />
                    <Image layout={fill} image={full} resizeMode="contain" />
                </View>
            </View>}
            <View ref={toolbar} layout={{ position: 'absolute', top: inset + 8, left: padding, right: padding, flexDirection: 'row', justifyContent: 'space-between' }}
                style={{ opacity: 0 }}>
                <Action label="Kapat" press={close} />
                {interactive && <Action label={zoom >= 1.25 ? '1×' : '2×'} press={toggleZoom} />}
            </View>
        </View>
    );
}

async function pageAt(page: number, signal: AbortSignal) {
    const response = await fetch('https://images-api.nasa.gov/search?q=Earth%20observation&media_type=image&page='
        + page + '&page_size=' + pageSize, { signal });
    if (!response.ok) throw new Error(`Page request failed (${response.status})`);
    const { collection } = await response.json() as { collection: Collection };
    const photos = collection.items.flatMap(({ data, links }) => {
        const thumb = links?.[0]?.href.replace('http://', 'https://');
        if (!thumb?.startsWith('https://images-assets.nasa.gov/') || !data[0]) return [];
        return [{ id: data[0].nasa_id, thumb, full: thumb.replace('~thumb.', '~large.'), label: data[0].title ?? 'NASA' }];
    });
    return { photos, next: collection.links?.some(link => link.rel === 'next') ? page + 1 : null };
}

export function Album({ bench = false }: { bench?: boolean }) {
    const root = useRootContext();
    const insets = useSafeAreaInsets();
    const [size, setSize] = useState(() => root.view.getFrame());
    const [photos, setPhotos] = useState<Photo[]>([]);
    const [error, setError] = useState(false);
    const [selection, setSelection] = useState<Selection>();
    const request = useRef<AbortController | null>(null);
    const next = useRef<number | null>(1);
    const [source] = useState(() => createListDataSource<{ row: Photo[] }>());

    const { width, height } = size;
    const side = Math.max(1, (width - padding * 2 - gap * 2) / 3);
    const header = insets.top + 112;

    useEffect(() => {
        const sub = root.addOnSizeChangedListener(({ width, height }) => setSize({ x: 0, y: 0, width, height }));
        return () => sub.remove();
    }, [root]);

    const load = useCallback(async () => {
        const page = next.current;
        if (page === null || request.current) return;
        const abort = new AbortController();
        request.current = abort;
        const start = performance.now();
        setError(false);
        try {
            const data = await pageAt(page, abort.signal);
            if (abort.signal.aborted) return;
            next.current = data.next;
            setPhotos(previous => {
                const seen = new Set(previous.map(photo => photo.id));
                return previous.concat(data.photos.filter(photo => {
                    if (seen.has(photo.id)) return false;
                    seen.add(photo.id);
                    return true;
                }));
            });
            if (bench) mark('PAGE index=' + page + ' count=' + data.photos.length + ' ms=' + elapsed(start));
        } catch {
            if (!abort.signal.aborted) setError(true);
        } finally {
            if (request.current === abort) request.current = null;
        }
    }, [bench]);

    useEffect(() => {
        void load();
        return () => request.current?.abort();
    }, [load]);

    useEffect(() => {
        source.replaceData(Array.from({ length: Math.ceil(photos.length / 3) }, (_, row) => ({
            key: photos[row * 3].id, type: 'row', data: photos.slice(row * 3, row * 3 + 3), height: side + gap,
        })));
    }, [source, photos, side]);

    const open = useCallback((photo: Photo, tile: Box) => {
        const { x, y } = root.view.getFrameInWindow();
        if (bench) mark('OPEN_BEGIN id=' + photo.id);
        setSelection({ photo, tile: { ...tile, x: tile.x - x, y: tile.y - y }, started: performance.now() });
    }, [bench, root]);

    const renderers = useMemo<ListRenderers<{ row: Photo[] }>>(() => ({
        row: ({ item }) => <View layout={{ height: side + gap, flexDirection: 'row', gap, paddingHorizontal: padding }}>
            {item.data.map(photo => <Tile key={photo.id} photo={photo} side={side} open={open} />)}
        </View>,
    }), [side, open]);

    const onScroll = useCallback(({ contentOffset }: ScrollEvent) => {
        if (!error && contentOffset.y + height - header + 3 * (side + gap) >= Math.ceil(photos.length / 3) * (side + gap)) {
            void load();
        }
    }, [error, height, header, side, photos.length, load]);

    useEffect(() => {
        if (!bench || !photos.length || !width || !height) return;
        const { x, y } = root.view.getFrameInWindow();
        mark('LAYOUT x=' + (x + padding + side / 2) + ' y=' + (y + header + side / 2)
            + ' closeY=' + (y + insets.top + 28) + ' width=' + width + ' height=' + height);
    }, [bench, photos.length, width, height, root, header, side, insets.top]);

    return (
        <View layout={{ flex: 1 }} style={{ background: '#f7f5ef' }}>
            <View layout={{ height: header, paddingTop: insets.top, paddingHorizontal: padding }}>
                <View layout={{ height: 53, justifyContent: 'center' }}>
                    <Text fontSize={30} fontWeight="bold" color={ink}>Kareler</Text>
                </View>
                <View layout={{ height: 36, justifyContent: 'center' }}>
                    <Text fontWeight="bold" color={accent}>Keşfet</Text>
                </View>
                <Text color="#546664" fontSize={12}>NASA · Dünya fotoğrafları</Text>
            </View>
            <List layout={{ flex: 1 }} dataSource={source} renderers={renderers} onScroll={onScroll} />
            {error && <Action label="Tekrar dene" press={() => void load()} />}
            {selection && <Viewer selection={selection} width={width} height={height} inset={insets.top} bench={bench}
                done={() => setSelection(undefined)} />}
        </View>
    );
}
