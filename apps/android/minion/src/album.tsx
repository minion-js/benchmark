import { useAnimatedStyle, useSharedValue, withTiming } from 'minion-js/motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Anchor, Image, ScrollView, Text, View, VirtualizedList, Zoomable, useAnchor, useMinionApp,
    useZoomController,
} from 'minion-js';
import { measure } from 'minion-js/measure';
import type { WindowRect } from 'minion-js/window';
import { getPlugin } from 'minion-js/plugins';

type Photo = { id: string; thumb: string; full: string; label: string };
type Page = { photos: Photo[]; next: number | null };
const album = getPlugin<{
    page: (index: number) => Promise<string>;
    local: () => Promise<string>;
    pick: () => Promise<string>;
}>('Album');
const bg = '#f7f5ef';
const ink = '#182625';
const accent = '#196762';
const action = { backgroundColor: accent, borderRadius: 20, paddingHorizontal: 14, height: 40, justifyContent: 'center' as const };
const actionText = { color: '#ffffff', fontSize: 14, fontWeight: 600 as const };
const gap = 5;
const padding = 12;
const timing = { duration: 300, easing: [0.2, 0, 0, 1] as [number, number, number, number] };
const overlay = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };
const mark = (bench: boolean, value: string) => {
    if (bench) console.log('BENCH_ALBUM_' + value);
};
const elapsed = (time: number) => (performance.now() - time).toFixed(2);

function Tile({ photo, side, open }: {
    photo: Photo; side: number; open: (photo: Photo, tile: WindowRect) => void;
}) {
    const anchor = useAnchor();

    return (
        <Anchor
            anchor={anchor}
            accessibilityRole="button"
            accessibilityLabel={photo.label}
            onPress={() => {
                const box = measure.view(anchor);
                if (box) open(photo, box);
            }}
            style={{ width: side, height: side, backgroundColor: '#dce6e3', overflow: 'hidden' }}
        >
            <Image source={photo.thumb} loading="lazy" fadeIn={false} contentFit="cover"
                style={{ width: side, height: side }} />
        </Anchor>
    );
}

function Viewer({ photo, tile, width, height, top, bottom, bench, done, started }: {
    photo: Photo; tile: WindowRect; width: number; height: number; top: number;
    bottom: number; bench: boolean; done: () => void; started: number;
}) {
    const progress = useSharedValue(0);
    const zoom = useZoomController();
    const closing = useRef(false);
    const [interactive, setInteractive] = useState(false);
    const [zoomed, setZoomed] = useState(false);
    const full = Math.min(width, height);
    const dx = useSharedValue(tile.x + tile.width / 2 - width / 2);
    const dy = useSharedValue(tile.y + tile.height / 2 - height / 2);
    const initial = useSharedValue(tile.width / full);
    const shade = useAnimatedStyle(() => ({ opacity: progress.value }));
    const hero = useAnimatedStyle(() => ({
        transform: [
            { translateX: dx.value * (1 - progress.value) },
            { translateY: dy.value * (1 - progress.value) },
            { scale: initial.value + (1 - initial.value) * progress.value },
        ],
    }));

    useEffect(() => {
        progress.value = withTiming(1, {
            ...timing,
            onEnd: (finished) => {
                if (!finished || closing.current) return;
                setInteractive(true);
                mark(bench, 'OPEN_END ms=' + elapsed(started));
            },
        });
    }, [bench, progress, started]);

    const close = () => {
        if (closing.current) return;
        closing.current = true;
        const time = performance.now();
        mark(bench, 'CLOSE_BEGIN');
        zoom.reset({ duration: 0 });
        setInteractive(false);
        progress.value = withTiming(0, {
            ...timing,
            onEnd: (finished) => {
                if (!finished) return;
                mark(bench, 'CLOSE_END ms=' + elapsed(time));
                done();
            },
        });
    };
    useMinionApp().onBack(close);

    const toggleZoom = () => {
        const time = performance.now();
        const next = zoom.value.scale < 1.25;
        mark(bench, 'ZOOM_BEGIN');
        zoom.zoomTo(next ? 2 : 1, { duration: 220 });
        setZoomed(next);
        // Native sample is used for the benchmark, after the animation has reached its target.
        if (bench) {
            const verify = () => {
                const scale = zoom.value.scale;
                if (Math.abs(scale - (next ? 2 : 1)) < 0.0001 || performance.now() - time > 1200) {
                    mark(bench, 'ZOOM_END ms=' + elapsed(time) + ' scale=' + scale.toFixed(2));
                } else requestAnimationFrame(verify);
            };
            requestAnimationFrame(verify);
        }
    };

    return (
        <View style={overlay}>
            <View style={[overlay, { backgroundColor: '#0e1516' }, shade]} />
            <View style={[{
                position: 'absolute', left: (width - full) / 2, top: (height - full) / 2,
                width: full, height: full,
            }, hero]}>
                {!interactive && <Image source={photo.thumb} fadeIn={false} contentFit="cover"
                    style={{ width: full, height: full }} />}
            </View>
            {interactive && (
                <Zoomable
                    controller={zoom} minScale={1} maxScale={4}
                    onInteractionEnd={({ scale }) => setZoomed(scale >= 1.25)} style={overlay}
                >
                    <Image source={photo.thumb} fadeIn={false} contentFit="contain" style={overlay} />
                    <Image source={photo.full} fadeIn={false} contentFit="contain" style={overlay} />
                </Zoomable>
            )}
            <View style={[{ position: 'absolute', top: top + 8, left: padding, right: padding,
                flexDirection: 'row', justifyContent: 'space-between' }, shade]}>
                <View onPress={close} accessibilityRole="button" style={action}><Text style={actionText}>Kapat</Text></View>
                {interactive && <View onPress={toggleZoom} accessibilityRole="button" style={action}>
                    <Text style={actionText}>{zoomed ? '1×' : '2×'}</Text>
                </View>}
            </View>
            {interactive && <Text numberOfLines={2} pointerEvents="none"
                style={{ position: 'absolute', left: 16, right: 16, bottom: bottom + 14, color: '#ffffff', fontSize: 14 }}>
                {photo.label}
            </Text>}
        </View>
    );
}

export function Album({ bench = false }: { bench?: boolean }) {
    const { safeArea: insets, window } = useMinionApp();
    const { width, height } = window;
    const root = useAnchor();
    const [photos, setPhotos] = useState<Photo[]>([]);
    const [localPhotos, setLocalPhotos] = useState<Photo[]>([]);
    const [local, setLocal] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(false);
    const [localError, setLocalError] = useState(false);
    const [picking, setPicking] = useState(false);
    const [selected, setSelected] = useState<{ photo: Photo; tile: WindowRect; started: number }>();
    const next = useRef<number | null>(1);
    const loading = useRef(false);
    const side = Math.max(1, (width - padding * 2 - gap * 2) / 3);
    const header = insets.top + 112;
    const load = useCallback(async () => {
        const page = next.current;
        if (loading.current || page === null) return;

        loading.current = true;
        setPending(true);
        setError(false);
        const started = performance.now();
        try {
            const data: Page = JSON.parse(await album.page(page));
            next.current = data.next;
            setPhotos(previous => {
                const seen = new Set(previous.map(photo => photo.id));
                return previous.concat(data.photos.filter(photo => {
                    if (seen.has(photo.id)) return false;
                    seen.add(photo.id);
                    return true;
                }));
            });
            mark(bench, 'PAGE index=' + page + ' count=' + data.photos.length + ' ms=' + elapsed(started));
        } catch {
            setError(true);
        } finally {
            loading.current = false;
            setPending(false);
        }
    }, [bench]);

    useEffect(() => { void load(); }, [load]);

    const showLocal = async () => {
        setLocal(true);
        setLocalError(false);
        try { setLocalPhotos(JSON.parse(await album.local())); }
        catch { setLocalError(true); }
    };
    const pick = async () => {
        if (picking) return;
        setPicking(true);
        setLocalError(false);
        try {
            const selection: Photo[] = JSON.parse(await album.pick());
            setLocalPhotos(selection);
            if (selection.length) setLocal(true);
        } catch {
            setLocal(true);
            setLocalError(true);
        } finally {
            setPicking(false);
        }
    };
    const open = useCallback((photo: Photo, tile: WindowRect) => {
        const box = measure.view(root);
        if (!box) return;
        mark(bench, 'OPEN_BEGIN id=' + photo.id);
        setSelected({ photo, tile: { ...tile, x: tile.x - box.x, y: tile.y - box.y }, started: performance.now() });
    }, [bench, root]);
    const active = local ? localPhotos : photos;
    const keys = useMemo(() => Array.from({ length: Math.ceil(active.length / 3) },
        (_, row) => active[row * 3].id), [active]);
    const renderRow = useCallback((row: number) => (
        <View style={{ flexDirection: 'row', gap }}>
            {active.slice(row * 3, row * 3 + 3).map(photo => (
                <Tile key={photo.id} photo={photo} side={side} open={open} />
            ))}
        </View>
    ), [active, open, side]);

    useEffect(() => {
        if (!bench || !photos.length || width <= 0) return;
        const point = measure.view(root);
        if (!point) return;
        mark(bench, 'LAYOUT x=' + (point.x + padding + side / 2) + ' y=' + (point.y + header + side / 2)
            + ' closeY=' + (point.y + insets.top + 28) + ' width=' + width + ' height=' + height);
    }, [bench, header, height, insets.top, photos.length, root, side, width]);

    return (
        <Anchor anchor={root} style={{ flex: 1, backgroundColor: bg }}>
            <View style={{ height: header, paddingTop: insets.top, paddingHorizontal: padding }}>
                <View style={{ height: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 30, fontWeight: 700, color: ink }}>Kareler</Text>
                    <View onPress={() => void pick()} accessibilityRole="button" style={action}>
                        <Text style={actionText}>+ Fotoğraf</Text>
                    </View>
                </View>
                <View style={{ height: 36, flexDirection: 'row', gap: 18, alignItems: 'center' }}>
                    <Text onPress={() => setLocal(false)} style={{ color: local ? ink : accent, fontWeight: 700 }}>Keşfet</Text>
                    <Text onPress={() => void showLocal()} style={{ color: local ? accent : ink, fontWeight: 700 }}>Fotoğraflarım</Text>
                </View>
                <Text style={{ height: 23, fontSize: 12, color: '#546664' }}>
                    {local ? 'Cihazındaki albüm' : 'NASA · Dünya fotoğrafları'}
                </Text>
            </View>
            <ScrollView
                key={local ? 'local' : 'online'}
                style={{ flex: 1, marginBottom: insets.bottom }}
                contentContainerStyle={{ paddingHorizontal: padding, paddingBottom: padding }}
                onScroll={({ offsetY }) => {
                    if (!local && !error && offsetY + height - header + 3 * (side + gap) >= keys.length * (side + gap))
                        void load();
                }}
            >
                <VirtualizedList itemKeys={keys} itemSize={side} gap={gap} overscanScreens={0.5} renderItem={renderRow} />
                {((local && (!active.length || localError)) || (!local && (pending || error))) &&
                    <Text onPress={local ? () => void showLocal() : error ? () => void load() : undefined}
                        style={{ color: ink, padding: 16 }}>
                        {local ? (localError ? 'Fotoğraf işlemi başarısız. Tekrar dene.' : 'Albümüne fotoğraf ekleyebilirsin.')
                            : (error ? 'Bağlantı kurulamadı. Tekrar dene.' : 'Fotoğraflar yükleniyor…')}
                    </Text>}
            </ScrollView>
            {selected && <Viewer {...selected} width={width} height={height} top={insets.top} bottom={insets.bottom}
                bench={bench} done={() => setSelected(undefined)} />}
        </Anchor>
    );
}
