import { Pressable, Text, View } from 'minion-js';

// Shared benchmark spec (kept identical in the React Native and Flutter apps).
export const SUBTITLES = [
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
    'Sed do eiusmod tempor incididunt ut labore et dolore',
    'Ut enim ad minim veniam, quis nostrud exercitation',
    'Duis aute irure dolor in reprehenderit in voluptate',
    'Excepteur sint occaecat cupidatat non proident sunt',
];

// hsl((i * 37) % 360, 65%, 55%) as hex; Minion styles accept hex colors.
const PALETTE = Array.from({ length: 360 }, (_, h) => {
    const f = (n: number) => {
        const k = (n + h / 30) % 12;
        const v = 0.55 - 0.65 * Math.min(0.55, 0.45) * Math.max(-1, Math.min(k - 3, 9 - k, 1));

        return Math.round(v * 255)
            .toString(16)
            .padStart(2, '0');
    };

    return `#${f(0)}${f(8)}${f(4)}`;
});

export function color(i: number) {
    return PALETTE[(i * 37) % 360];
}

export function mark(name: string) {
    // Two frames after commit so the marker follows the first presented content.
    requestAnimationFrame(() => requestAnimationFrame(() => console.log(`BENCH_READY ${name}`)));
}

// Press-to-visible latency: the press handler stores its time; the screen that shows the
// result logs the elapsed time at the first animation frame after its commit.
let pressedAt = 0;

export function pressed() {
    pressedAt = performance.now();
}

export function shown(name: string) {
    const started = pressedAt;

    requestAnimationFrame(() =>
        console.log(`BENCH_${name} latency=${(performance.now() - started).toFixed(2)}`),
    );
}

export function CenterButton({ label, onPress }: { label: string; onPress: () => void }) {
    return (
        <View style={{ flex: 1, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center' }}>
            <Pressable
                onPress={() => {
                    pressed();
                    onPress();
                }}
                style={{
                    width: 300,
                    height: 120,
                    borderRadius: 16,
                    backgroundColor: '#2f6fde',
                    justifyContent: 'center',
                    alignItems: 'center',
                }}
            >
                <Text style={{ fontSize: 20, fontWeight: 700, color: '#ffffff' }}>{label}</Text>
            </Pressable>
        </View>
    );
}

export function SmallRow({ i }: { i: number }) {
    return (
        <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 }}>
            <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: color(i) }} />
            <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: 700, color: '#19232d' }}>Row {i}</Text>
                <Text numberOfLines={1} style={{ fontSize: 12, color: '#5b6672' }}>
                    {SUBTITLES[i % SUBTITLES.length]}
                </Text>
            </View>
        </View>
    );
}
