// Cross-framework benchmark runner: Minion, React Native, Flutter and NitroUI.
// Usage: node run.mjs [--rounds-start N] [--rounds-scroll N] [--rounds-anim N] [--only a,b]
// Requires one physical device over adb (ANDROID_SERIAL when several are connected).
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { minionActivity, minionVariants } from '../../apps/android/minion/benchmark-variants.mjs';
import { nitroApp } from '../../apps/android/nitro-ui/benchmark-app.mjs';

const execFileAsync = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../apps/android');
const adbPath = path.join(process.env.ANDROID_HOME, 'platform-tools', 'adb.exe');
const out = path.join(root, 'runs');
const arg = (name, fallback) => {
    const i = process.argv.indexOf(name);

    return i === -1 ? fallback : process.argv[i + 1];
};
// --suites picks scenarios (default: all); --rounds-<suite> overrides round counts.
const suites = (arg('--suites') ?? 'start,scroll,anim,nav,mount,tap,images').split(',');
const defaultRounds = { start: 10, scroll: 3, anim: 3, nav: 3, mount: 5, tap: 2, images: 3 };
const rounds = Object.fromEntries(
    Object.entries(defaultRounds).map(([name, count]) => [
        name,
        suites.includes(name) ? Number(arg(`--rounds-${name}`, count)) : 0,
    ]),
);
const outputName = arg('--out', 'raw');
const refreshOverride = arg('--refresh-hz');
const refreshHz = Number(refreshOverride);
if (refreshOverride !== undefined && !(Number.isFinite(refreshHz) && refreshHz > 0))
    throw new Error('--refresh-hz must be a positive number');
const tapCenter = 'input tap 540 1200';
const defaultApps = 'minion-khr,minion-ahb,react-native,flutter';
const nitroApk = arg('--apk-nitro-ui', nitroApp.apk);
const selectedApps = arg('--only', defaultApps + (existsSync(path.resolve(root, nitroApk)) ? ',nitro-ui' : '')).split(',');
const apps = [
    ...minionVariants.map((app) => ({
        ...app,
        activity: minionActivity,
        apk: arg('--apk-' + app.name, app.apk),
    })),
    {
        name: 'react-native',
        pkg: arg('--rn-id', 'dev.minionbench.rn'),
        activity: 'dev.minionbench.rn.MainActivity',
        apk: 'rn/android/app/build/outputs/apk/release/app-release.apk',
    },
    {
        name: 'flutter',
        pkg: 'dev.minionbench.flutterbench',
        activity: 'dev.minionbench.flutterbench.MainActivity',
        apk: 'flutter/build/app/outputs/flutter-apk/app-release.apk',
    },
    { ...nitroApp, apk: nitroApk },
].filter((app) => selectedApps.includes(app.name));

const adb = (...args) => execFileSync(adbPath, args, { encoding: 'utf8', maxBuffer: 64 << 20 });
const shell = (command) => adb('shell', command);
// 8 fast flings down, then 4 up, run on the device so timing is not host-bound.
const flings =
    'for i in 1 2 3 4 5 6 7 8; do input swipe 540 1900 540 500 80; sleep 0.9; done; ' +
    'for i in 1 2 3 4; do input swipe 540 600 540 2000 80; sleep 0.9; done';

let since;
function launch(app, scenario) {
    shell(`am force-stop ${app.pkg}`);
    execFileSync('powershell', ['-NoProfile', '-Command', 'Start-Sleep -Milliseconds 800']);
    since = shell('date +%s.%3N').trim();
    const result = shell(
        `am start -W -a android.intent.action.VIEW -d bench://${scenario} -n ${app.pkg}/${app.activity}`,
    );

    return Number(/TotalTime: (\d+)/.exec(result)?.[1] ?? NaN);
}

async function waitForLog(pattern, timeoutMs) {
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
        const log = adb('logcat', '-t', since, '-v', 'epoch');
        const match = log.split('\n').find((line) => pattern.test(line));

        if (match) return { line: match, log };
        await sleep(250);
    }

    if (pattern.source.startsWith('BENCH_READY')) throw Error('App not ready');
    return { line: null, log: adb('logcat', '-t', since, '-v', 'epoch') };
}

const epoch = (line) => Number(/^\s*(\d+\.\d+)/.exec(line)?.[1] ?? NaN);

const thermalStatus = () =>
    Number(/^Thermal Status:\s*(\d+)/m.exec(shell('dumpsys thermalservice'))?.[1] ?? NaN);

function pss(app) {
    const info = shell(`dumpsys meminfo ${app.pkg}`);

    return Number(/TOTAL PSS:\s+(\d+)/.exec(info)?.[1] ?? /TOTAL\s+(\d+)/.exec(info)?.[1] ?? NaN);
}

function cpuTicks(app) {
    const pid = shell(`pidof ${app.pkg}`).trim().split(/\s+/)[0];
    const fields = shell(`cat /proc/${pid}/stat`).split(') ')[1].split(' ');

    // utime and stime are fields 14 and 15; the slice starts at field 3.
    return Number(fields[11]) + Number(fields[12]);
}

const adbAsync = (...args) =>
    execFileAsync(adbPath, args, { encoding: 'utf8', maxBuffer: 64 << 20 }).then((r) => r.stdout);

// Framework-neutral frame measurement: SurfaceFlinger keeps the last 128 present
// timestamps of every layer. FrameTimeline only sees HWUI frames, so it misses the
// GL surfaces Minion and Flutter draw into. Poll all app layers and merge presents.
async function measure(app, ms, deviceScript) {
    const listed = shell('dumpsys SurfaceFlinger --list')
        .split('\n')
        .map((line) => {
            // SurfaceFlinger addresses layers by the unwrapped, numbered name.
            const wrapped = /^RequestedLayerState\{(.*?#(\d+))(?=\s|\})(.*)\}$/.exec(line.trim());
            const parentId = /\bparentId=(\d+)/.exec(wrapped?.[3] ?? '')?.[1];
            return { name: wrapped?.[1] ?? line.trim(), id: wrapped?.[2], parentId };
        });
    const parents = new Map(listed.filter((layer) => layer.id).map((layer) => [layer.id, layer]));
    const presenterLayer = /^(?:MinionImpeller|ImpellerSurface)(?:#\d+)?$/;
    const ownedPresenter = (layer) => {
        if (!app.name.startsWith('minion') || !presenterLayer.test(layer.name)) return false;
        if (!layer.parentId) {
            return listed.filter((entry) => presenterLayer.test(entry.name)).length === 1;
        }

        for (let parent = parents.get(layer.parentId); parent; parent = parents.get(parent.parentId)) {
            if (parent.name.includes(app.pkg)) return true;
        }

        return false;
    };
    const layers = listed
        .filter((layer) => layer.name.includes(app.pkg) || ownedPresenter(layer))
        .map((layer) => layer.name)
        .filter(
            (line) =>
                !/^(Background|Bounds|ActivityRecord|Splash)/.test(line) &&
                !line.includes('InputSink'),
        );
    const script = layers
        .map((layer) => `echo '#L ${layer}'; dumpsys SurfaceFlinger --latency '${layer}'`)
        .join('; ');
    const presents = new Map(layers.map((layer) => [layer, new Set()]));
    // Animation runs continuously: exclude the ring buffer's pre-measurement history,
    // then report long gaps as stutter as well as keeping the original README metrics.
    const animationBaseline = new Map();
    let period = 0;
    const cpu0 = cpuTicks(app);
    const t0 = Date.now();
    const actor = deviceScript ? adbAsync('shell', deviceScript) : Promise.resolve();

    while (Date.now() - t0 < ms) {
        const text = await adbAsync('shell', script);

        for (const section of text.split('#L ').slice(1)) {
            const [name, periodLine, ...lines] = section.split('\n');
            const set = presents.get(name.trim());

            period = Number(periodLine) || period;
            let latest = 0;
            for (const line of lines) {
                const actual = Number(line.trim().split(/\s+/)[1]);

                if (set && actual > 0 && actual < 9e18) {
                    set.add(actual);
                    latest = Math.max(latest, actual);
                }
            }

            if (!deviceScript && latest && !animationBaseline.has(name.trim()))
                animationBaseline.set(name.trim(), latest);
        }

        await sleep(300);
    }

    await actor;
    const cpu1 = cpuTicks(app);
    const elapsed = Date.now() - t0;
    const [layer, set] = [...presents].sort((a, b) => b[1].size - a[1].size)[0] ?? ['', new Set()];
    if (refreshOverride !== undefined) period = 1e9 / refreshHz;
    const times = [...set].sort((a, b) => a - b);

    if (times.length < 2) throw new Error(`SurfaceFlinger returned no frame timings for ${app.name}`);
    // Gaps over 100 ms are idle time between flings, not dropped frames.
    const intervals = times.slice(1).map((t, i) => t - times[i]);
    const motion = intervals.filter((d) => d < 1e8);
    const sorted = [...motion].sort((a, b) => a - b);
    const pct = (p) =>
        sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] / 1e4) / 100 : null;
    const janky = motion.filter((d) => d > 1.5 * period).length;
    const motionS = motion.reduce((a, b) => a + b, 0) / 1e9;
    const baseline = animationBaseline.get(layer);
    const activeIntervals = intervals.filter((_, index) => times[index] >= baseline);
    const activeJanky = activeIntervals.filter((d) => d > 1.5 * period).length;

    return {
        layer,
        frames: times.length,
        fps: motionS ? Math.round((motion.length / motionS) * 10) / 10 : 0,
        jankyFrames: janky,
        jankPct: motion.length ? Math.round((1000 * janky) / motion.length) / 10 : null,
        p50Ms: pct(0.5),
        p95Ms: pct(0.95),
        p99Ms: pct(0.99),
        maxMs: sorted.length ? Math.round(sorted.at(-1) / 1e4) / 100 : null,
        gapsOver100Ms: intervals.length - motion.length,
        ...(!deviceScript && activeIntervals.length
            ? {
                  activeJankPct: Math.round((1000 * activeJanky) / activeIntervals.length) / 10,
                  activeMaxMs: Math.round(Math.max(...activeIntervals) / 1e4) / 100,
              }
            : {}),
        vsyncMs: Math.round(period / 1e4) / 100,
        // /proc ticks are 10 ms; percent of one core.
        cpuPct: Math.round(((cpu1 - cpu0) * 10 * 100) / elapsed),
    };
}

mkdirSync(out, { recursive: true });
const results = { device: {}, apps: {} };

results.device = {
    model: shell('getprop ro.product.model').trim(),
    android: shell('getprop ro.build.version.release').trim(),
    soc: shell('getprop ro.soc.model').trim(),
    time: new Date().toISOString(),
    thermalStart: thermalStatus(),
};

for (const app of apps) {
    const apk = path.resolve(root, app.apk);
    if (!process.argv.includes('--installed')) adb('install', '-r', apk);
    const remote = shell('pm path ' + app.pkg).split('package:')[1]?.trim();
    const digest = createHash('sha256').update(readFileSync(apk)).digest('hex');
    if (!remote || !shell('sha256sum ' + remote).startsWith(digest)) throw Error('APK mismatch for ' + app.name);
    results.apps[app.name] = {
        apkBytes: statSync(apk).size,
        apkSha256: digest,
        start: [],
        scroll: [],
        anim: [],
        nav: [],
        mount: [],
        tap: [],
        images: [],
    };
}

const latencies = (pattern) =>
    [...adb('logcat', '-t', since).matchAll(pattern)].map((match) => Number(match[1]));

shell('input keyevent KEYCODE_WAKEUP');


// Cold starts, interleaved across apps to spread thermal effects.
for (let r = 0; r < rounds.start; r++) {
    for (const app of apps) {
        shell('input keyevent KEYCODE_WAKEUP');
        const totalTime = launch(app, 'list');
        const { line, log } = await waitForLog(/BENCH_READY list/, 10000);
        const startLine = log.split('\n').find((l) => l.includes('START u0') && l.includes(app.pkg));
        const contentMs = line && startLine ? Math.round((epoch(line) - epoch(startLine)) * 1000) : null;

        await sleep(2500);
        const idlePss = pss(app);

        results.apps[app.name].start.push({ totalTime, contentMs, idlePssKb: idlePss });
        console.log(`[start ${r + 1}/${rounds.start}] ${app.name}: displayed=${totalTime}ms content=${contentMs}ms pss=${idlePss}KB`);
    }
}

// List scrolling: 8 flings down, 4 up, inside one 16 s SurfaceFlinger measurement.
for (let r = 0; r < rounds.scroll; r++) {
    for (const app of apps) {
        shell('input keyevent KEYCODE_WAKEUP');
        launch(app, 'list');
        await waitForLog(/BENCH_READY list/, 10000);
        await sleep(2000);
        const frames = await measure(app, 16000, flings);
        const afterPss = pss(app);

        results.apps[app.name].scroll.push({ ...frames, pssAfterKb: afterPss });
        console.log(`[scroll ${r + 1}/${rounds.scroll}] ${app.name}: ${JSON.stringify(frames)} pss=${afterPss}KB`);
    }
}

// Per-frame state-driven animation of 300 boxes; trace 10 s of the 12 s run.
for (let r = 0; r < rounds.anim; r++) {
    for (const app of apps) {
        shell('input keyevent KEYCODE_WAKEUP');
        launch(app, 'anim');
        await waitForLog(/BENCH_READY anim/, 10000);
        await sleep(500);
        const frames = await measure(app, 10000);
        const { line } = await waitForLog(/BENCH_ANIM/, 8000);
        const ticks = Number(/ticks=(\d+)/.exec(line ?? '')?.[1] ?? NaN);
        const ms = Number(/ms=(\d+)/.exec(line ?? '')?.[1] ?? NaN);
        const updatesPerSec = Math.round((ticks / ms) * 10000) / 10;

        results.apps[app.name].anim.push({ ...frames, ticks, updatesPerSec, pssKb: pss(app) });
        console.log(`[anim ${r + 1}/${rounds.anim}] ${app.name}: ${JSON.stringify(frames)} updates/s=${updatesPerSec}`);
    }
}

// Page transitions with each framework's standard navigator: 8 open (tap) / back cycles.
// Latency: press handler to the first frame callback after the detail page commits.
for (let r = 0; r < rounds.nav; r++) {
    for (const app of apps) {
        shell('input keyevent KEYCODE_WAKEUP');
        launch(app, 'nav');
        await waitForLog(/BENCH_READY nav/, 10000);
        await sleep(1000);
        const cycles =
            'for i in 1 2 3 4 5 6 7 8; do ' +
            `${tapCenter}; sleep 1.4; input keyevent KEYCODE_BACK; sleep 1.4; done`;
        const frames = await measure(app, 26000, cycles);
        const values = latencies(/BENCH_NAV latency=([\d.]+)/g);

        results.apps[app.name].nav.push({ ...frames, latencies: values });
        console.log(
            `[nav ${r + 1}/${rounds.nav}] ${app.name}: latencies=${values.join(',')} ${JSON.stringify(frames)}`,
        );
    }
}

// First render of a 600-row (about 1800 node) screen after a button press.
for (let r = 0; r < rounds.mount; r++) {
    for (const app of apps) {
        shell('input keyevent KEYCODE_WAKEUP');
        launch(app, 'mount');
        await waitForLog(/BENCH_READY mount/, 10000);
        await sleep(1000);
        shell(tapCenter);
        const { line } = await waitForLog(/BENCH_MOUNT latency=/, 10000);
        const latency = Number(/latency=([\d.]+)/.exec(line ?? '')?.[1] ?? NaN);

        results.apps[app.name].mount.push({ latency });
        console.log(`[mount ${r + 1}/${rounds.mount}] ${app.name}: latency=${latency}ms`);
    }
}

// Tap response: 20 presses on a counter button.
for (let r = 0; r < rounds.tap; r++) {
    for (const app of apps) {
        shell('input keyevent KEYCODE_WAKEUP');
        launch(app, 'tap');
        await waitForLog(/BENCH_READY tap/, 10000);
        await sleep(1000);
        shell(`for i in $(seq 1 20); do ${tapCenter}; sleep 0.35; done`);
        await sleep(1000);
        const values = latencies(/BENCH_TAP latency=([\d.]+)/g);

        results.apps[app.name].tap.push({ latencies: values });
        console.log(`[tap ${r + 1}/${rounds.tap}] ${app.name}: ${values.length} taps, ${values.join(',')}`);
    }
}

// Scrolling a list of bundled JPEG thumbnails, same flings as the text list.
for (let r = 0; r < rounds.images; r++) {
    for (const app of apps) {
        shell('input keyevent KEYCODE_WAKEUP');
        launch(app, 'images');
        await waitForLog(/BENCH_READY images/, 10000);
        await sleep(2000);
        const frames = await measure(app, 16000, flings);
        const afterPss = pss(app);

        results.apps[app.name].images.push({ ...frames, pssAfterKb: afterPss });
        console.log(`[images ${r + 1}/${rounds.images}] ${app.name}: ${JSON.stringify(frames)} pss=${afterPss}KB`);
    }
}

for (const app of apps) shell(`am force-stop ${app.pkg}`);
results.device.thermalEnd = thermalStatus();
writeFileSync(path.join(out, `${outputName}.json`), JSON.stringify(results, (key, value) => key === 'layer' ? undefined : value, 2));
console.log(`Saved ${path.join(out, `${outputName}.json`)}`);
