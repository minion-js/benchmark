import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MarketStress, RanksStress } from './Stress';
import { Album } from './Album';

// Provided by React Native at runtime; missing from the template's TS lib setting.
declare const performance: { now(): number };

// Shared benchmark spec (kept identical in the Minion and Flutter apps):
// list: 1000 fixed-height (72dp) rows, avatar + two texts + value.
// anim: 300 absolutely positioned 20dp boxes, re-rendered from JS state every frame.
// nav: standard navigator (native-stack), home button opens a 60-row detail page.
// mount: a button replaces the screen with 600 rows (about 1800 nodes).
// tap: a button whose label counts presses.
// images: 300 virtualized rows with a 96x72 bundled JPEG and a title.
const ROWS = 1000;
const BOXES = 300;
const ANIM_MS = 12000;
const SUBTITLES = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
  'Sed do eiusmod tempor incididunt ut labore et dolore',
  'Ut enim ad minim veniam, quis nostrud exercitation',
  'Duis aute irure dolor in reprehenderit in voluptate',
  'Excepteur sint occaecat cupidatat non proident sunt',
];
const IMAGES = [
  require('./assets/img_0.jpg'),
  require('./assets/img_1.jpg'),
  require('./assets/img_2.jpg'),
  require('./assets/img_3.jpg'),
  require('./assets/img_4.jpg'),
  require('./assets/img_5.jpg'),
  require('./assets/img_6.jpg'),
  require('./assets/img_7.jpg'),
  require('./assets/img_8.jpg'),
  require('./assets/img_9.jpg'),
  require('./assets/img_10.jpg'),
  require('./assets/img_11.jpg'),
  require('./assets/img_12.jpg'),
  require('./assets/img_13.jpg'),
  require('./assets/img_14.jpg'),
  require('./assets/img_15.jpg'),
  require('./assets/img_16.jpg'),
  require('./assets/img_17.jpg'),
  require('./assets/img_18.jpg'),
  require('./assets/img_19.jpg'),
  require('./assets/img_20.jpg'),
  require('./assets/img_21.jpg'),
  require('./assets/img_22.jpg'),
  require('./assets/img_23.jpg'),
];

// hsl((i * 37) % 360, 65%, 55%) as hex, identical to the Minion app.
const PALETTE = Array.from({ length: 360 }, (_, h) => {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const v =
      0.55 -
      0.65 * Math.min(0.55, 0.45) * Math.max(-1, Math.min(k - 3, 9 - k, 1));

    return Math.round(v * 255)
      .toString(16)
      .padStart(2, '0');
  };

  return `#${f(0)}${f(8)}${f(4)}`;
});

function color(i: number) {
  return PALETTE[(i * 37) % 360];
}

function mark(name: string) {
  // Two frames after commit so the marker follows the first presented content.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => console.log(`BENCH_READY ${name}`)),
  );
}

// Press-to-visible latency, measured the same way in all three apps.
let pressedAt = 0;

function shown(name: string) {
  const started = pressedAt;

  requestAnimationFrame(() =>
    console.log(
      `BENCH_${name} latency=${(performance.now() - started).toFixed(2)}`,
    ),
  );
}

function CenterButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#ffffff',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Pressable
        onPress={() => {
          pressedAt = performance.now();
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
        <Text style={{ fontSize: 20, fontWeight: '700', color: '#ffffff' }}>
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

function SmallRow({ i }: { i: number }) {
  return (
    <View
      style={{
        height: 48,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
      }}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 8,
          backgroundColor: color(i),
        }}
      />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: '#19232d' }}>
          Row {i}
        </Text>
        <Text numberOfLines={1} style={{ fontSize: 12, color: '#5b6672' }}>
          {SUBTITLES[i % SUBTITLES.length]}
        </Text>
      </View>
    </View>
  );
}

function Row({ i }: { i: number }) {
  return (
    <View
      style={{
        height: 72,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
      }}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: color(i),
        }}
      />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: '#19232d' }}>
          Item #{i}
        </Text>
        <Text numberOfLines={1} style={{ fontSize: 14, color: '#5b6672' }}>
          {SUBTITLES[i % SUBTITLES.length]}
        </Text>
      </View>
      <Text style={{ fontSize: 14, color: '#19232d' }}>
        {(i * 7919) % 10000}
      </Text>
    </View>
  );
}

function List() {
  const data = useMemo(() => Array.from({ length: ROWS }, (_, i) => i), []);

  useEffect(() => mark('list'), []);

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: '#ffffff' }}
      data={data}
      keyExtractor={i => String(i)}
      getItemLayout={(_, index) => ({
        length: 72,
        offset: 72 * index,
        index,
      })}
      renderItem={({ item }) => <Row i={item} />}
    />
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
      else
        console.log(
          `BENCH_ANIM ticks=${ticks.current} ms=${Math.round(elapsed)}`,
        );
    };

    frame = requestAnimationFrame(step);

    return () => cancelAnimationFrame(frame);
  }, []);

  const boxes = [];
  const s = t / 1000;

  for (let i = 0; i < BOXES; i++) {
    const x = (Math.sin(s * (0.5 + (i % 7) * 0.15) + i) * 0.45 + 0.5) * 372;
    const y =
      (Math.cos(s * (0.4 + (i % 5) * 0.2) + i * 1.3) * 0.45 + 0.5) * 820;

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

const DETAIL_ROWS = Array.from({ length: 60 }, (_, i) => i);

function NavHome() {
  const navigation = useNavigation<any>();

  useEffect(() => mark('nav'), []);

  return (
    <CenterButton
      label="Open details"
      onPress={() => navigation.navigate('Detail')}
    />
  );
}

function NavDetail() {
  useEffect(() => shown('NAV'), []);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <View style={{ padding: 16 }}>
        <Text style={{ fontSize: 24, fontWeight: '700', color: '#19232d' }}>
          Details
        </Text>
      </View>
      {DETAIL_ROWS.map(i => (
        <SmallRow key={i} i={i} />
      ))}
    </ScrollView>
  );
}

const Stack = createNativeStackNavigator();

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

const MOUNT_ROWS = Array.from({ length: 600 }, (_, i) => i);

function MountedRows() {
  useEffect(() => shown('MOUNT'), []);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#ffffff' }}>
      {MOUNT_ROWS.map(i => (
        <SmallRow key={i} i={i} />
      ))}
    </ScrollView>
  );
}

function Mount() {
  const [open, setOpen] = useState(false);

  useEffect(() => mark('mount'), []);

  return open ? (
    <MountedRows />
  ) : (
    <CenterButton label="Render 600 rows" onPress={() => setOpen(true)} />
  );
}

function Tap() {
  const [count, setCount] = useState(0);

  useEffect(() => mark('tap'), []);
  useEffect(() => {
    if (count > 0) shown('TAP');
  }, [count]);

  return (
    <CenterButton
      label={`Count: ${count}`}
      onPress={() => setCount(n => n + 1)}
    />
  );
}

function ImageRow({ i }: { i: number }) {
  return (
    <View
      style={{
        height: 88,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
      }}
    >
      <Image
        source={IMAGES[i % 24]}
        style={{ width: 96, height: 72, borderRadius: 8 }}
      />
      <Text
        style={{ flex: 1, marginLeft: 12, fontSize: 16, color: '#19232d' }}
      >
        Photo #{i}
      </Text>
    </View>
  );
}

function Images() {
  const data = useMemo(() => Array.from({ length: 300 }, (_, i) => i), []);

  useEffect(() => mark('images'), []);

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: '#ffffff' }}
      data={data}
      keyExtractor={i => String(i)}
      getItemLayout={(_, index) => ({
        length: 88,
        offset: 88 * index,
        index,
      })}
      renderItem={({ item }) => <ImageRow i={item} />}
    />
  );
}

const scenarios: Record<string, () => React.JSX.Element> = {
  list: List,
  anim: Anim,
  nav: Nav,
  mount: Mount,
  tap: Tap,
  images: Images,
  market: MarketStress,
  ranks: RanksStress,
  album: () => <Album />,
  albumbench: () => <Album bench />,
};

export default function App() {
  const [scenario, setScenario] = useState<string | null>(null);

  useEffect(() => {
    Linking.getInitialURL().then(url => {
      const name = url?.replace('bench://', '') ?? 'album';

      setScenario(name in scenarios ? name : 'list');
    });
  }, []);

  if (scenario === null)
    return <View style={{ flex: 1, backgroundColor: '#ffffff' }} />;
  const Scenario = scenarios[scenario];

  return <Scenario />;
}
