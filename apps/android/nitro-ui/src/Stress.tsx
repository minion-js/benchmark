import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, ScrollViewContent, Text, View } from 'nitro-ui-renderer';

declare const performance: { now(): number };

const COLUMNS = 8;
const ROWS = 100;
const PLAYERS = 100;
const SORTS = 48;
const ROW_HEIGHT = 48;
const SORT_MS = 250;
const MARKET_MS = 12000;
const rows = Array.from({ length: ROWS }, (_, i) => i);
const columns = Array.from({ length: COLUMNS }, (_, i) => i);
const ids = Array.from({ length: PLAYERS }, (_, i) => i + 1);
const palette = ['#3086c5', '#8852bc', '#178a67', '#cf4a60'];
const playerName = (id: number) => 'Player ' + String(id).padStart(4, '0');

const cents = (index: number, tick: number) => 3500 + (index * 7919 + tick * 1133) % 18500;
const score = (id: number, sort: number) =>
    650 + (id * 137 + sort * (19 * id % 61 + 10)) % 670;
const order = (sort: number) => [...ids].sort((a, b) => score(b, sort) - score(a, sort) || a - b);

function StressScreen({ market }: { market: boolean }) {
    const name = market ? 'market' : 'ranks';
    const [frame, setFrame] = useState({ tick: 0, progress: 1, done: false });
    const commits = useRef(0);
    const sortStart = useRef(new Map<number, number>());
    const sortTimes = useRef<number[]>([]);

    useLayoutEffect(() => {
        if (frame.tick > 0 && !frame.done) commits.current++;
        const started = sortStart.current.get(frame.tick);
        if (started !== undefined) {
            sortStart.current.delete(frame.tick);
            requestAnimationFrame(() => sortTimes.current.push(performance.now() - started));
        }
        if (frame.done) {
            const check = market ? cents(COLUMNS * ROWS - 1, frame.tick) : score(order(SORTS)[0], SORTS);
            console.log(`BENCH_STRESS_END ${name} ticks=${frame.tick} commits=${commits.current} check=${check}`);
            if (!market) console.log(`BENCH_STRESS_SORT_TIMES ${sortTimes.current.map(ms => ms.toFixed(3)).join(',')}`);
        }
    }, [frame, market, name]);

    useEffect(() => {
        let handle = 0;
        let start = 0;
        let sortAt = 0;
        let tick = 0;
        const step = (now: number) => {
            if (start === 0) {
                start = now;
                sortAt = now - SORT_MS;
                if (market) console.log(`BENCH_STRESS_START ${name}`);
            }
            if (market) {
                const done = now - start >= MARKET_MS;
                if (!done) tick++;
                setFrame({ tick, progress: 1, done });
                if (done) return;
            } else {
                if (now - sortAt >= SORT_MS) {
                    if (tick === SORTS) {
                        setFrame({ tick, progress: 1, done: true });
                        return;
                    }
                    tick++;
                    if (tick === 1) {
                        sortAt = now;
                        console.log(`BENCH_STRESS_START ${name}`);
                    } else {
                        sortAt += SORT_MS;
                    }
                    sortStart.current.set(tick, performance.now());
                }
                const unit = tick > 0 ? Math.min(1, (now - sortAt) / SORT_MS) : 1;
                setFrame({ tick, progress: 1 - (1 - unit) ** 3, done: false });
            }
            handle = requestAnimationFrame(step);
        };
        const warmup = setTimeout(() => {
            handle = requestAnimationFrame(step);
        }, 1000);
        return () => {
            clearTimeout(warmup);
            cancelAnimationFrame(handle);
        };
    }, [market, name]);

    return (
        <View layout={{ flex: 1, paddingTop: 24 }} style={{ background: '#fafafa' }}>
            <ScrollView layout={{ flex: 1 }}>
                <ScrollViewContent>
                    {market ? <Market tick={frame.tick} /> : <Ranks sort={frame.tick} progress={frame.progress} />}
                </ScrollViewContent>
            </ScrollView>
        </View>
    );
}

function Market({ tick }: { tick: number }) {
    return <View>{rows.map(row => (
        <View key={row} layout={{ flexDirection: 'row', height: 24 }}>
            {columns.map(column => {
                const index = row * COLUMNS + column;
                const price = cents(index, tick);
                const rising = (index + tick) % 2 === 0;
                const background = rising
                    ? (price % 2 ? '#27895c' : '#389975')
                    : (price % 2 ? '#bb4d53' : '#ca6262');

                return (
                    <View key={column}
                        layout={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', borderWidth: 0.5 }}
                        style={{ background, borderColor: '#ffffff' }}>
                        <Text numberOfLines={1} color="#ffffff" fontSize={10} fontWeight="semibold" text={(price / 100).toFixed(2)} />
                    </View>
                );
            })}
        </View>
    ))}</View>;
}

function Ranks({ sort, progress }: { sort: number; progress: number }) {
    const next = useMemo(() => order(sort), [sort]);
    const previous = useMemo(() => order(Math.max(0, sort - 1)), [sort]);

    return <View layout={{ height: PLAYERS * ROW_HEIGHT }}>
        {next.map((id, index) => {
            const old = previous.indexOf(id);
            const change = old - index;
            const top = (old + (index - old) * progress) * ROW_HEIGHT;
            const points = score(id, sort);
            const changeText = change > 0 ? '▲ ' + change : change < 0 ? '▼ ' + -change : ' ';

            return (
                <View key={id}
                    layout={{
                        position: 'absolute', top, left: 0, right: 0, height: ROW_HEIGHT,
                        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10,
                    }}
                    style={{ background: index === 0 ? '#fff5dc' : '#fafafa' }}>
                    <Text layout={{ width: 25 }} color="#5a6470" fontSize={11} text={String(index + 1)} />
                    <View layout={{ width: 29, height: 29, justifyContent: 'center', alignItems: 'center' }}
                        style={{ cornerRadius: 15, background: palette[id % palette.length] }}>
                        <Text color="#ffffff" fontSize={11} text={String(id)} />
                    </View>
                    <View layout={{ flex: 1, paddingLeft: 10 }}>
                        <Text fontSize={13} fontWeight="semibold" color="#202631" text={playerName(id)} />
                        <Text fontSize={10} color="#66717d" text={'Level ' + Math.floor(points / 100)} />
                    </View>
                    <View layout={{ alignItems: 'flex-end' }}>
                        <Text fontSize={13} fontWeight="semibold" color="#202631" text={String(points)} />
                        <Text fontSize={10} color={change > 0 ? '#187e57' : '#b94550'} text={changeText} />
                    </View>
                    <View layout={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 0.5 }}
                        style={{ background: '#e2e5ea' }} />
                </View>
            );
        })}
    </View>;
}

export const MarketStress = () => <StressScreen market />;
export const RanksStress = () => <StressScreen market={false} />;
