import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createQueue } from '../src/utils/createQueue.ts';
import { linear, standard } from '../src/utils/easing.ts';
import { fit } from '../src/utils/fit.ts';
import { formatDate, formatDuration, formatTime } from '../src/utils/format.ts';
import { getExcerpt, splitMatches } from '../src/utils/getExcerpt.ts';
import { getVisibleHeight } from '../src/utils/getVisibleHeight.ts';
import { clampOffset, getZoomOffset } from '../src/utils/zoom.ts';

const WINDOW = { width: 400, height: 800 };
const PHOTO = { width: 1280, height: 960 };

test('times are written in UTC', () => {
    assert.equal(formatTime(1767601692), '08:28');
    assert.equal(formatDate(1767601692), '5 January 2026');
    assert.equal(formatDuration(75.9), '1:15');
});

test('media keeps its shape in a box', () => {
    assert.deepEqual(fit(PHOTO, { width: 260, height: 320 }), { width: 260, height: 195 });
});

test('the curve starts at 0, ends at 1 and is fast at first', () => {
    assert.equal(standard(0), 0);
    assert.equal(standard(1), 1);
    assert.ok(standard(0.5) > 0.8);
    assert.equal(linear(0.3), 0.3);
});

test('an excerpt starts at a word near the match', () => {
    const text = 'one two three four five six seven eight nine';

    assert.equal(getExcerpt(text, 'two'), text);
    assert.equal(getExcerpt(text, 'eight'), '…four five six seven eight nine');
});

test('every match is a part of its own', () => {
    assert.deepEqual(splitMatches('Tea and tea', 'tea'), [
        { text: 'Tea', isMatch: true },
        { text: ' and ', isMatch: false },
        { text: 'tea', isMatch: true },
    ]);
});

test('only the part inside the list is visible', () => {
    const area = { y: 100, height: 500 };

    assert.equal(getVisibleHeight({ y: 0, height: 200 }, area), 100);
    assert.equal(getVisibleHeight({ y: 700, height: 200 }, area), 0);
});

test('a zoomed photo keeps the tapped point and its edges', () => {
    assert.deepEqual(getZoomOffset({ x: 200, y: 400 }, PHOTO, WINDOW), { x: -0, y: -0 });
    assert.deepEqual(clampOffset({ x: 900, y: 900 }, PHOTO, WINDOW), { x: 300, y: 0 });
});

test('at most the given number of tasks runs at once', async () => {
    const enqueue = createQueue(2);
    let running = 0;
    let highest = 0;

    const task = async () => {
        running++;
        highest = Math.max(highest, running);
        await new Promise((resolve) => setImmediate(resolve));
        running--;

        return highest;
    };

    await Promise.all(Array.from({ length: 7 }, () => enqueue(task)));
    assert.equal(highest, 2);
    assert.equal(running, 0);
});
