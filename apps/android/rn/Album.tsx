import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
    Animated, BackHandler, Easing, FlatList, Image, NativeModules, PanResponder, Pressable,
    StatusBar, StyleSheet, Text, View, useWindowDimensions,
    type GestureResponderEvent,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

type Photo = { id: string; thumb: string; full: string; label: string };
type Page = { photos: Photo[]; next: number | null };
type Box = { x: number; y: number; width: number; height: number };
type ViewRef = ComponentRef<typeof View>;
const now = () => (globalThis as typeof globalThis & { performance: { now(): number } }).performance.now();
const album = NativeModules.KarelerAlbum as {
    page: (index: number) => Promise<string>;
    local: () => Promise<string>;
    pick: () => Promise<string>;
};
const bg = '#f7f5ef';
const ink = '#182625';
const accent = '#196762';
const padding = 12;
const gap = 5;
const ease = Easing.bezier(0.2, 0, 0, 1);
const fill = StyleSheet.absoluteFill;
const action = { backgroundColor: accent, borderRadius: 20, paddingHorizontal: 14, height: 40, justifyContent: 'center' as const };
const actionText = { color: '#ffffff', fontSize: 14, fontWeight: '600' as const };
const mark = (bench: boolean, value: string) => {
    if (bench) console.info('BENCH_ALBUM_' + value);
};
const elapsed = (time: number) => (now() - time).toFixed(2);
const button = (label: string, press: () => void) => (
    <Pressable onPress={press} accessibilityRole="button" style={action}><Text style={actionText}>{label}</Text></Pressable>
);

const Tile = memo(function Tile({ photo, side, open }: {
    photo: Photo; side: number; open: (photo: Photo, tile: ViewRef) => void;
}) {
    const ref = useRef<ViewRef>(null);

    return (
        <View ref={ref} collapsable={false} style={{ width: side, height: side, backgroundColor: '#dce6e3' }}>
            <Pressable accessibilityRole="button" accessibilityLabel={photo.label}
                onPress={() => { if (ref.current) open(photo, ref.current); }}>
                <Image source={{ uri: photo.thumb }} resizeMode="cover" fadeDuration={0}
                    style={{ width: side, height: side }} />
            </Pressable>
        </View>
    );
});

function Viewer({ photo, tile, width, height, top, bottom, bench, started, done }: {
    photo: Photo; tile: Box; width: number; height: number; top: number; bottom: number;
    bench: boolean; started: number; done: () => void;
}) {
    const progress = useRef(new Animated.Value(0)).current;
    const scale = useRef(new Animated.Value(1)).current;
    const x = useRef(new Animated.Value(0)).current;
    const y = useRef(new Animated.Value(0)).current;
    const pose = useRef({ scale: 1, x: 0, y: 0 });
    const zoomAnimation = useRef<Animated.CompositeAnimation | undefined>(undefined);
    const closing = useRef(false);
    const [interactive, setInteractive] = useState(false);
    const [zoomed, setZoomed] = useState(false);
    const side = Math.min(width, height);
    const dx = tile.x + tile.width / 2 - width / 2;
    const dy = tile.y + tile.height / 2 - height / 2;
    const shift = (from: number, to: number) => progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });

    useEffect(() => {
        const animation = Animated.timing(progress, { toValue: 1, duration: 300, easing: ease, useNativeDriver: true });
        animation.start(({ finished }) => {
            if (!finished || closing.current) return;
            setInteractive(true);
            mark(bench, 'OPEN_END ms=' + elapsed(started));
        });
        return () => animation.stop();
    }, [bench, progress, started]);

    const close = useCallback(() => {
        if (closing.current) return;
        closing.current = true;
        mark(bench, 'CLOSE_BEGIN');
        const time = now();
        zoomAnimation.current?.stop();
        setInteractive(false);
        Animated.timing(progress, { toValue: 0, duration: 300, easing: ease, useNativeDriver: true }).start(({ finished }) => {
            if (!finished) return;
            mark(bench, 'CLOSE_END ms=' + elapsed(time));
            done();
        });
    }, [bench, done, progress]);
    useEffect(() => {
        const sub = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
        return () => sub.remove();
    }, [close]);

    const toggleZoom = () => {
        if (zoomAnimation.current) return;
        const target = pose.current.scale < 1.25 ? 2 : 1;
        const time = now();
        mark(bench, 'ZOOM_BEGIN');
        const animate = (value: Animated.Value, toValue: number) =>
            Animated.timing(value, { toValue, duration: 220, easing: ease, useNativeDriver: true });
        const next = Animated.parallel([animate(scale, target), animate(x, 0), animate(y, 0)]);
        zoomAnimation.current = next;
        next.start(({ finished }) => {
            zoomAnimation.current = undefined;
            if (!finished) return;
            pose.current = { scale: target, x: 0, y: 0 };
            setZoomed(target > 1);
            mark(bench, 'ZOOM_END ms=' + elapsed(time) + ' scale=' + target.toFixed(2));
        });
    };

    const pan = useMemo(() => {
        let origin: { fingers: number; cx: number; cy: number; span: number; scale: number; x: number; y: number } | undefined;
        const points = (event: GestureResponderEvent) => {
            const [a, b] = event.nativeEvent.touches;
            if (!a) return;
            return b ? { fingers: 2, cx: (a.pageX + b.pageX) / 2 - width / 2,
                cy: (a.pageY + b.pageY) / 2 - height / 2, span: Math.max(1, Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)) }
                : { fingers: 1, cx: a.pageX - width / 2, cy: a.pageY - height / 2, span: 1 };
        };
        const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
        return PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onPanResponderGrant: event => {
                const point = points(event);
                if (point && !zoomAnimation.current) origin = { ...point, ...pose.current };
            },
            onPanResponderMove: event => {
                const point = points(event);
                if (!point || zoomAnimation.current) return;
                if (!origin || origin.fingers !== point.fingers) origin = { ...point, ...pose.current };
                const factor = Math.min(4, Math.max(1, origin.scale * point.span / origin.span));
                const ratio = factor / origin.scale;
                const left = clamp(point.cx - (origin.cx - origin.x) * ratio, width * (factor - 1) / 2);
                const top = clamp(point.cy - (origin.cy - origin.y) * ratio, height * (factor - 1) / 2);
                pose.current = { scale: factor, x: left, y: top };
                x.setValue(left);
                y.setValue(top);
                scale.setValue(factor);
            },
            onPanResponderRelease: () => { origin = undefined; setZoomed(pose.current.scale >= 1.25); },
            onPanResponderTerminate: () => { origin = undefined; setZoomed(pose.current.scale >= 1.25); },
        });
    }, [height, scale, width, x, y]);

    return (
        <View style={fill}>
            <Animated.View style={[fill, { backgroundColor: '#0e1516', opacity: progress }]} />
            {!interactive && <Animated.View style={{
                position: 'absolute', left: (width - side) / 2, top: (height - side) / 2,
                width: side, height: side,
                transform: [{ translateX: shift(dx, 0) }, { translateY: shift(dy, 0) }, { scale: shift(tile.width / side, 1) }],
            }}>
                <Image source={{ uri: photo.thumb }} resizeMode="cover" fadeDuration={0} style={fill} />
            </Animated.View>}
            {interactive && (
                <View style={[fill, { overflow: 'hidden' }]} {...pan.panHandlers}>
                    <Animated.View style={[fill, { transform: [{ translateX: x }, { translateY: y }, { scale }] }]}>
                        <Image source={{ uri: photo.thumb }} resizeMode="contain" fadeDuration={0} style={fill} />
                        <Image source={{ uri: photo.full }} resizeMode="contain" fadeDuration={0} style={fill} />
                    </Animated.View>
                </View>
            )}
            <Animated.View style={{ position: 'absolute', top: top + 8, left: padding, right: padding,
                flexDirection: 'row', justifyContent: 'space-between', opacity: progress }}>
                {button('Kapat', close)}
                {interactive && button(zoomed ? '1×' : '2×', toggleZoom)}
            </Animated.View>
            {interactive && <Text numberOfLines={2} pointerEvents="none"
                style={{ position: 'absolute', left: 16, right: 16, bottom: bottom + 14, color: '#ffffff', fontSize: 14 }}>
                {photo.label}
            </Text>}
        </View>
    );
}

function AlbumScreen({ bench }: { bench: boolean }) {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const [screen, setScreen] = useState({ width, height });
    const root = useRef<ViewRef>(null);
    const [photos, setPhotos] = useState<Photo[]>([]);
    const [localPhotos, setLocalPhotos] = useState<Photo[]>([]);
    const [local, setLocal] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(false);
    const [localError, setLocalError] = useState(false);
    const [picking, setPicking] = useState(false);
    const [selected, setSelected] = useState<{ photo: Photo; tile: Box; started: number }>();
    const next = useRef<number | null>(1);
    const loading = useRef(false);
    const side = Math.max(1, (screen.width - padding * 2 - gap * 2) / 3);
    const header = insets.top + 112;
    const load = useCallback(async () => {
        const page = next.current;
        if (loading.current || page === null) return;
        loading.current = true;
        setPending(true);
        setError(false);
        const start = now();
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
            mark(bench, 'PAGE index=' + page + ' count=' + data.photos.length + ' ms=' + elapsed(start));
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
    const open = useCallback((photo: Photo, tile: ViewRef) => {
        const started = now();
        const screenRoot = root.current;
        if (!screenRoot) return;
        screenRoot.measureInWindow((rootX, rootY) => {
            tile.measureInWindow((x, y, w, h) => {
                if (w <= 0 || h <= 0) return;
                mark(bench, 'OPEN_BEGIN id=' + photo.id);
                setSelected({ photo, tile: { x: x - rootX, y: y - rootY, width: w, height: h }, started });
            });
        });
    }, [bench]);
    const active = local ? localPhotos : photos;
    const rows = useMemo(() => Array.from({ length: Math.ceil(active.length / 3) },
        (_, row) => active.slice(row * 3, row * 3 + 3)), [active]);
    const renderRow = useCallback(({ item }: { item: Photo[] }) => (
        <View style={{ flexDirection: 'row', gap, height: side + gap }}>
            {item.map(photo => <Tile key={photo.id} photo={photo} side={side} open={open} />)}
        </View>
    ), [open, side]);
    const done = useCallback(() => setSelected(undefined), []);

    useEffect(() => {
        if (!bench || !photos.length) return;
        root.current?.measureInWindow((x, y) => {
            mark(bench, 'LAYOUT x=' + (x + padding + side / 2) + ' y=' + (y + header + side / 2)
                + ' closeY=' + (y + insets.top + 28) + ' width=' + screen.width + ' height=' + screen.height);
        });
    }, [bench, header, insets.top, photos.length, screen, side]);
    const status = local
        ? (localError ? 'Fotoğraf işlemi başarısız. Tekrar dene.' : !active.length ? 'Albümüne fotoğraf ekleyebilirsin.' : '')
        : (error ? 'Bağlantı kurulamadı. Tekrar dene.' : pending ? 'Fotoğraflar yükleniyor…' : '');

    return (
        <View ref={root} collapsable={false} onLayout={({ nativeEvent: { layout } }) =>
            setScreen(previous => previous.width === layout.width && previous.height === layout.height ? previous
                : { width: layout.width, height: layout.height })}
            style={{ flex: 1, backgroundColor: bg }}>
            <StatusBar barStyle="dark-content" />
            <View style={{ height: header, paddingTop: insets.top, paddingHorizontal: padding }}>
                <View style={{ height: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: ink, fontSize: 30, fontWeight: '700' }}>Kareler</Text>
                    {button('+ Fotoğraf', () => void pick())}
                </View>
                <View style={{ height: 36, flexDirection: 'row', alignItems: 'center', gap: 18 }}>
                    <Text onPress={() => setLocal(false)} style={{ color: local ? ink : accent, fontWeight: '700' }}>Keşfet</Text>
                    <Text onPress={() => void showLocal()} style={{ color: local ? accent : ink, fontWeight: '700' }}>Fotoğraflarım</Text>
                </View>
                <Text style={{ color: '#546664', fontSize: 12 }}>{local ? 'Cihazındaki albüm' : 'NASA · Dünya fotoğrafları'}</Text>
            </View>
            <FlatList
                key={local ? 'local' : 'online'}
                data={rows} renderItem={renderRow} keyExtractor={row => row[0].id}
                getItemLayout={(_, index) => ({ length: side + gap, offset: index * (side + gap), index })}
                initialNumToRender={10} windowSize={2} maxToRenderPerBatch={6} updateCellsBatchingPeriod={16}
                style={{ marginBottom: insets.bottom }} contentContainerStyle={{ paddingHorizontal: padding, paddingBottom: padding }}
                onEndReached={local || error ? undefined : () => void load()}
                onEndReachedThreshold={3 * (side + gap) / Math.max(1, screen.height - header)}
                ListFooterComponent={status ? <Text onPress={local ? () => void showLocal() : error ? () => void load() : undefined}
                    style={{ color: ink, padding: 16 }}>{status}</Text> : undefined}
            />
            {selected && <Viewer {...selected} {...screen} top={insets.top} bottom={insets.bottom} bench={bench} done={done} />}
        </View>
    );
}
export function Album({ bench = false }: { bench?: boolean }) {
    return <SafeAreaProvider><AlbumScreen bench={bench} /></SafeAreaProvider>;
}
