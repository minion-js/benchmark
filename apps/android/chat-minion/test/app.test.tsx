import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';

import { useMinionApp } from 'minion-js';
import { systemMetrics } from 'minion-js/system-metrics';
import {
    act,
    advanceTimers,
    cleanup,
    fireEvent,
    mockPlugin,
    render,
    screen,
} from 'minion-js/testing';

import App from '../../../windows/chat-minion/src/App.tsx';
import { router } from '../../../windows/chat-minion/src/router.ts';

const WIDTH = 392;
const HEIGHT = 872;
const STATUS_BAR = 36;
const NAVIGATION_BAR = 20;
const KEYBOARD = 300;
const CUTOUT = 30;
const SIDE_BAR = 48;
// a 16:9 video in full height would reach under the side bar
const LANDSCAPE_WIDTH = 760;
const CONTENT = /(?:text|image|input|video) (-?[\d.]+),-?[\d.]+ ([\d.]+)x/g;
const SURFACE = /scroll (-?[\d.]+),-?[\d.]+ ([\d.]+)x/g;

const setMetrics = (keyboardHeight = 0, left = 0, right = 0) =>
    act(() =>
        (globalThis as any).__minionSystemMetrics(
            JSON.stringify({
                ...systemMetrics.current,
                navigationBarVisible: true,
                statusBarVisible: true,
                keyboardHeight,
                safeAreaInsets: { top: STATUS_BAR, right, bottom: NAVIGATION_BAR, left },
            }),
        ),
    );

const openChat = async (title: string) => {
    await fireEvent.press(screen.getAllByText(title)[0]);
    await advanceTimers(500);
};

const goBack = async () => {
    await act(() => useMinionApp().back());
    await advanceTimers(500);
};

beforeEach(async () => {
    globalThis.fetch = (async (url: string) => {
        const file = readFileSync(url.replace('asset:///', 'public/'), 'utf8');

        return { json: async () => JSON.parse(file) };
    }) as any;
    router.reset('/');
    render(<App />, { width: WIDTH, height: HEIGHT });
    await setMetrics();
});

afterEach(cleanup);

const has = (role: Parameters<typeof screen.queryByRole>[0], name?: string) =>
    screen.queryByRole(role, { name }) !== null;

test('the list and a chat are two pages', async () => {
    assert.equal(has('button', 'Settings'), true);

    await openChat('Everything');
    assert.equal(has('button', 'Back'), true);

    await goBack();
    assert.equal(has('button', 'Back'), false);
    assert.equal(has('button', 'Settings'), true);
});

test('the header and the composer do not wait for the messages', async () => {
    globalThis.fetch = () => new Promise(() => {});
    await openChat('Everything');
    assert.equal(has('button', 'Back'), true);
    assert.equal(has('button', 'Send'), true);
});

test('a long press opens the menu and back closes it', async () => {
    await openChat('Everything');
    await fireEvent.longPress(screen.getAllByText('This is the last message.').at(-1)!);
    await advanceTimers(400);
    assert.equal(has('menuitem', 'Reply'), true);

    await goBack();
    assert.equal(has('menuitem', 'Reply'), false);
    assert.equal(has('button', 'Back'), true);
});

test('back closes the photo and the search before it leaves the chat', async () => {
    await openChat('Everything');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Photo' }).at(-1)!);
    await advanceTimers(600);
    assert.equal(has('horizontalscrollview'), true);

    await goBack();
    assert.equal(has('horizontalscrollview'), false);

    await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
    await advanceTimers(300);
    assert.equal(has('button', 'Close search'), true);

    await goBack();
    assert.equal(has('button', 'Close search'), false);
    assert.equal(has('button', 'Back'), true);
});

test('the composer stands on the navigation bar and on the keyboard', async () => {
    const getBottom = () => {
        const { y, height } = screen.getByRole('button', { name: 'Send' });

        return y + height;
    };

    await openChat('Everything');

    const gap = HEIGHT - NAVIGATION_BAR - getBottom();

    await setMetrics(KEYBOARD);
    assert.equal(getBottom(), HEIGHT - KEYBOARD - gap);
});

test('landscape keeps the content of every screen out of the safe area at the sides', async () => {
    await cleanup();
    router.reset('/');

    const { debug } = render(<App />, { width: LANDSCAPE_WIDTH, height: WIDTH });

    mockPlugin('Media3', {
        create: () => ({ id: 1, state: { position: 0 } }),
        state: () => ({ position: 0 }),
        command: () => ({ position: 0 }),
        release: () => {},
    });

    await setMetrics(0, CUTOUT, SIDE_BAR);

    const assertInside = () => {
        const content = [...debug().matchAll(CONTENT)]
            .map(([, x, width]) => ({ start: Number(x), end: Number(x) + Number(width) }))
            // the photos beside the open one wait outside the window
            .filter(({ start, end }) => end > 0 && start < LANDSCAPE_WIDTH);

        assert.ok(content.length > 0);

        for (const { start, end } of content) {
            assert.ok(start >= CUTOUT && end <= LANDSCAPE_WIDTH - SIDE_BAR, `${start} to ${end}`);
        }

        // the surfaces still reach both edges
        for (const [, x, width] of debug().matchAll(SURFACE)) {
            assert.deepEqual([Number(x), Number(width)], [0, LANDSCAPE_WIDTH]);
        }
    };

    assertInside();
    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    await advanceTimers(500);
    assertInside();
    await goBack();

    await openChat('Everything');
    assertInside();

    const list = screen.getByRole('scrollview');
    const end = list.node.scroll!;

    await fireEvent.scroll(list, { y: end - 650 });
    await fireEvent.press(screen.getAllByRole('button', { name: 'Photo' }).at(-1)!);
    await advanceTimers(600);
    assert.equal(has('horizontalscrollview'), true);
    assertInside();
    await goBack();

    await act(() => (globalThis as any).__minionAppState('active'));
    await fireEvent.scroll(list, { y: end - 250 });
    await advanceTimers(500);
    await fireEvent.press(screen.getAllByRole('button', { name: 'Video' }).at(-1)!);
    await advanceTimers(600);
    await fireEvent.pressAt(LANDSCAPE_WIDTH / 2, WIDTH / 2);
    assert.equal(has('button', 'Leave full screen'), true);
    assertInside();
    await goBack();

    await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
    await advanceTimers(300);
    await fireEvent.changeText(screen.getByLabel('Search'), 'the');
    await advanceTimers(300);
    assertInside();
});

test('a video gives its player back out of view and goes on when it returns', async () => {
    const calls: string[] = [];
    let created = 0;

    mockPlugin('Media3', {
        create: () => {
            calls.push(`create ${++created}`);

            return { id: created, state: { position: 0 } };
        },
        state: () => ({ position: 4 }),
        command: (id: number, command: string, { position = 4 }: { position?: number }) => {
            calls.push(command === 'seek' ? `seek ${id} to ${position}` : `${command} ${id}`);

            return { position };
        },
        release: (id: number) => {
            calls.push(`release ${id}`);
        },
    });

    await act(() => (globalThis as any).__minionAppState('active'));
    await openChat('Everything');

    const list = screen.getAllByRole('scrollview').at(-1)!;
    const end = list.node.scroll!;
    const scrollUp = async (distance: number) => {
        calls.length = 0;
        await fireEvent.scroll(list, { y: end - distance });
        await advanceTimers(500);
    };

    assert.deepEqual(calls, ['create 1', 'play 1']);

    // just beyond the edge
    await scrollUp(500);
    assert.deepEqual(calls, ['pause 1']);

    await scrollUp(0);
    assert.deepEqual(calls, ['play 1']);

    await scrollUp(700);
    assert.equal(has('button', 'Video'), true);
    assert.deepEqual(calls, ['pause 1', 'release 1']);

    await scrollUp(0);
    assert.deepEqual(calls, ['create 2', 'seek 2 to 4', 'play 2']);
});
