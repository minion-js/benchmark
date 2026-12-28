import { useEffect, useMemo, useRef, useState } from 'react';
import { createStackNavigator, NavigationContainer, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation';
import { createListDataSource, Image, List, ScrollView, ScrollViewContent, TapGestureRecognizer, Text, View } from 'nitro-ui-renderer';

import { BenchmarkLaunch } from 'app-benchmarklaunch';
import { MarketStress, RanksStress } from './Stress';
import { photos } from './photos';
import { Album } from './Album';

const subtitles = [
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
    'Sed do eiusmod tempor incididunt ut labore et dolore',
    'Ut enim ad minim veniam, quis nostrud exercitation',
    'Duis aute irure dolor in reprehenderit in voluptate',
    'Excepteur sint occaecat cupidatat non proident sunt',
];

const palette = Array.from({ length: 360 }, (_, h) => {
    const channel = (n: number) => {
        const k = (n + h / 30) % 12;
        const v = 0.55 - 0.65 * 0.45 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        return Math.round(v * 255).toString(16).padStart(2, '0');
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`;
});
const color = (i: number) => palette[(i * 37) % 360];
const fill = { flex: 1 };
const white = { background: '#ffffff' };
const center = { justifyContent: 'center', alignItems: 'center' } as const;
const row = { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 } as const;
const titleColor = '#19232d';
const subtitleColor = '#5b6672';
let pressedAt = 0;

function mark(name: string) {
    requestAnimationFrame(() => requestAnimationFrame(() => console.log(`BENCH_READY ${name}`)));
}

function shown(name: string) {
    const started = pressedAt;
    requestAnimationFrame(() => console.log(`BENCH_${name} latency=${(performance.now() - started).toFixed(2)}`));
}

function CenterButton({ label, onPress }: { label: string; onPress: () => void }) {
    const action = useRef(onPress);
    action.current = onPress;
    const gestures = useMemo(() => {
        const tap = new TapGestureRecognizer();
        tap.onTap = () => {
            pressedAt = performance.now();
            action.current();
        };
        return [tap];
    }, []);

    return (
        <View layout={{ ...fill, ...center }} style={white}>
            <View layout={{ ...center, width: 300, height: 120 }} style={{ cornerRadius: 16, background: '#2f6fde' }} gestureRecognizers={gestures}>
                <Text fontSize={20} fontWeight="bold" color="#ffffff" text={label} />
            </View>
        </View>
    );
}

function Row({ i, small = false }: { i: number; small?: boolean }) {
    const size = small ? 32 : 48;

    return (
        <View layout={{ ...row, height: small ? 48 : 72 }}>
            <View layout={{ width: size, height: size }} style={{ cornerRadius: small ? 8 : 24, background: color(i) }} />
            <View layout={{ ...fill, marginLeft: 12 }}>
                <Text fontSize={small ? 15 : 16} fontWeight="bold" color={titleColor} text={small ? `Row ${i}` : `Item #${i}`} />
                <Text fontSize={small ? 12 : 14} numberOfLines={1} color={subtitleColor} text={subtitles[i % subtitles.length]} />
            </View>
            {!small && <Text fontSize={14} color={titleColor} text={String((i * 7919) % 10000)} />}
        </View>
    );
}

function ImageRow({ i }: { i: number }) {
    return (
        <View layout={{ ...row, height: 88 }}>
            <Image image={photos[i % photos.length]} resizeMode="cover" layout={{ width: 96, height: 72 }} style={{ cornerRadius: 8 }} />
            <Text layout={{ ...fill, marginLeft: 12 }} fontSize={16} color={titleColor} text={`Photo #${i}`} />
        </View>
    );
}

const listRenderers = { row: ({ item }: { item: { data: number } }) => <Row i={item.data} /> };
const imageRenderers = { row: ({ item }: { item: { data: number } }) => <ImageRow i={item.data} /> };

function BenchmarkList({ images = false }: { images?: boolean }) {
    const dataSource = useMemo(() => {
        const source = createListDataSource<{ row: number }>();
        source.replaceData(Array.from({ length: images ? 300 : 1000 }, (_, i) => ({
            key: String(i), type: 'row', height: images ? 88 : 72, data: i,
        })));
        return source;
    }, [images]);

    useEffect(() => mark(images ? 'images' : 'list'), [images]);

    return <List layout={fill} style={white} dataSource={dataSource} renderers={images ? imageRenderers : listRenderers} />;
}

function Anim() {
    const [time, setTime] = useState(0);
    const ticks = useRef(0);

    useEffect(() => {
        mark('anim');
        const start = performance.now();
        let frame = 0;
        const step = () => {
            const elapsed = performance.now() - start;
            ticks.current++;
            setTime(elapsed);
            if (elapsed < 12000) frame = requestAnimationFrame(step);
            else console.log(`BENCH_ANIM ticks=${ticks.current} ms=${Math.round(elapsed)}`);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, []);

    const s = time / 1000;
    return (
        <View layout={fill} style={white}>
            {Array.from({ length: 300 }, (_, i) => {
                const left = (Math.sin(s * (0.5 + (i % 7) * 0.15) + i) * 0.45 + 0.5) * 372;
                const top = (Math.cos(s * (0.4 + (i % 5) * 0.2) + i * 1.3) * 0.45 + 0.5) * 820;
                return <View key={i} layout={{ position: 'absolute', left, top, width: 20, height: 20 }} style={{ cornerRadius: 4, background: color(i) }} />;
            })}
        </View>
    );
}

type NavRoutes = { Home: undefined; Detail: undefined };
const Stack = createStackNavigator<NavRoutes>();
const detailRows = Array.from({ length: 60 }, (_, i) => i);
const mountRows = Array.from({ length: 600 }, (_, i) => i);

function NavHome() {
    const navigation = useNavigation<StackNavigationProp<NavRoutes>>();
    useEffect(() => mark('nav'), []);
    return <CenterButton label="Open details" onPress={() => navigation.navigate('Detail')} />;
}

function NavDetail() {
    useEffect(() => shown('NAV'), []);

    return (
        <ScrollView layout={fill} style={white}>
            <ScrollViewContent>
                <Text layout={{ padding: 16 }} fontSize={24} fontWeight="bold" color={titleColor}>Details</Text>
                {detailRows.map(i => <Row key={i} i={i} small />)}
            </ScrollViewContent>
        </ScrollView>
    );
}

function Nav() {
    return (
        <NavigationContainer>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
                <Stack.Screen name="Home" component={NavHome} />
                <Stack.Screen name="Detail" component={NavDetail} />
            </Stack.Navigator>
        </NavigationContainer>
    );
}

function MountedRows() {
    useEffect(() => shown('MOUNT'), []);

    return (
        <ScrollView layout={fill} style={white}>
            <ScrollViewContent>
                {mountRows.map(i => <Row key={i} i={i} small />)}
            </ScrollViewContent>
        </ScrollView>
    );
}

function Mount() {
    const [open, setOpen] = useState(false);
    useEffect(() => mark('mount'), []);
    return open ? <MountedRows /> : <CenterButton label="Render 600 rows" onPress={() => setOpen(true)} />;
}

function Tap() {
    const [count, setCount] = useState(0);
    useEffect(() => mark('tap'), []);
    useEffect(() => {
        if (count > 0) shown('TAP');
    }, [count]);
    return <CenterButton label={`Count: ${count}`} onPress={() => setCount(n => n + 1)} />;
}

const scenarios = new Map([
    ['list', () => <BenchmarkList />],
    ['images', () => <BenchmarkList images />],
    ['anim', Anim],
    ['nav', Nav],
    ['mount', Mount],
    ['tap', Tap],
    ['market', MarketStress],
    ['ranks', RanksStress],
    ['album', () => <Album />],
    ['albumbench', () => <Album bench />],
]);

export function App() {
    const [scenario] = useState(() => new BenchmarkLaunch().scenario());
    const Scenario = scenarios.get(scenario);
    return Scenario ? <Scenario /> : <BenchmarkList />;
}
