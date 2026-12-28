import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, registerRootComponent, ScrollView, Text, View, VirtualizedList } from 'minion-js';
import * as Linking from 'minion-js/linking';
import { Router } from 'minion-js/react/router';
import { router } from './router.ts';
import { CenterButton, color, mark, shown, SmallRow, SUBTITLES } from './shared.tsx';
import { MarketStress, RanksStress } from './stress.tsx';
import { Album } from './album.tsx';

// list: 1000 fixed-height (72dp) rows, avatar + two texts + value.
// anim: 300 absolutely positioned 20dp boxes, re-rendered from JS state every frame.
// nav: standard router, home button opens a 60-row detail page (see src/routes).
// mount: a button replaces the screen with 600 rows (about 1800 nodes).
// tap: a button whose label counts presses.
// images: 300 virtualized rows with a 96x72 bundled JPEG and a title.
const ROWS = 1000;
const BOXES = 300;
const ANIM_MS = 12000;

function Row({ i }: { i: number }) {
    return (
        <View style={{ height: 72, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 }}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: color(i) }} />
            <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ fontSize: 16, fontWeight: 700, color: '#19232d' }}>Item #{i}</Text>
                <Text numberOfLines={1} style={{ fontSize: 14, color: '#5b6672' }}>
                    {SUBTITLES[i % SUBTITLES.length]}
                </Text>
            </View>
            <Text style={{ fontSize: 14, color: '#19232d' }}>{(i * 7919) % 10000}</Text>
        </View>
    );
}

function List() {
    const keys = useMemo(() => Array.from({ length: ROWS }, (_, i) => i), []);

    useEffect(() => mark('list'), []);

    return (
        <ScrollView style={{ flex: 1, backgroundColor: '#ffffff' }}>
            <VirtualizedList itemKeys={keys} itemSize={72} renderItem={(i) => <Row i={i} />} />
        </ScrollView>
    );
}

function Anim() {
    const [t, setT] = useState(0);
    const ticks = useRef(0);

    useEffect(() => {
        mark('anim');
        const start = performance.now();
        let frame = 0;
        const step = () => {
            const elapsed = performance.now() - start;

            ticks.current++;
            setT(elapsed);
            if (elapsed < ANIM_MS) frame = requestAnimationFrame(step);
            else console.log(`BENCH_ANIM ticks=${ticks.current} ms=${Math.round(elapsed)}`);
        };

        frame = requestAnimationFrame(step);

        return () => cancelAnimationFrame(frame);
    }, []);

    const boxes = [];
    const s = t / 1000;

    for (let i = 0; i < BOXES; i++) {
        const x = (Math.sin(s * (0.5 + (i % 7) * 0.15) + i) * 0.45 + 0.5) * 372;
        const y = (Math.cos(s * (0.4 + (i % 5) * 0.2) + i * 1.3) * 0.45 + 0.5) * 820;

        boxes.push(
            <View
                key={i}
                style={{
                    position: 'absolute',
                    left: x,
                    top: y,
                    width: 20,
                    height: 20,
                    borderRadius: 4,
                    backgroundColor: color(i),
                }}
            />,
        );
    }

    return <View style={{ flex: 1, backgroundColor: '#ffffff' }}>{boxes}</View>;
}

const MOUNT_ROWS = Array.from({ length: 600 }, (_, i) => i);

function MountedRows() {
    useEffect(() => shown('MOUNT'), []);

    return (
        <ScrollView style={{ flex: 1, backgroundColor: '#ffffff' }}>
            {MOUNT_ROWS.map((i) => (
                <SmallRow key={i} i={i} />
            ))}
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

    return <CenterButton label={`Count: ${count}`} onPress={() => setCount((n) => n + 1)} />;
}

function ImageRow({ i }: { i: number }) {
    return (
        <View style={{ height: 88, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 }}>
            <Image
                source={`file:///android_asset/bench/img_${i % 24}.jpg`}
                style={{ width: 96, height: 72, borderRadius: 8 }}
            />
            <Text style={{ flex: 1, marginLeft: 12, fontSize: 16, color: '#19232d' }}>Photo #{i}</Text>
        </View>
    );
}

function Images() {
    const keys = useMemo(() => Array.from({ length: 300 }, (_, i) => i), []);

    useEffect(() => mark('images'), []);

    return (
        <ScrollView style={{ flex: 1, backgroundColor: '#ffffff' }}>
            <VirtualizedList itemKeys={keys} itemSize={88} renderItem={(i) => <ImageRow i={i} />} />
        </ScrollView>
    );
}

const scenarios: Record<string, () => React.JSX.Element> = {
    list: List,
    anim: Anim,
    nav: () => <Router router={router} />,
    mount: Mount,
    tap: Tap,
    images: Images,
    market: MarketStress,
    ranks: RanksStress,
    album: () => <Album />,
    albumbench: () => <Album bench />,
};

function App() {
    const [scenario, setScenario] = useState<string | null>(null);

    useEffect(() => {
        void Linking.getInitialURL().then((url) => {
            const name = url?.replace('bench://', '') ?? 'album';

            setScenario(name in scenarios ? name : 'list');
        });
    }, []);

    if (scenario === null) return <View style={{ flex: 1, backgroundColor: '#ffffff' }} />;
    const Scenario = scenarios[scenario];

    return <Scenario />;
}

registerRootComponent(App);
