import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import ListViewportTracker from '../src/lib/tw-list-monitor-viewport.js';
import monitorAdapter, {
    formatMonitorValue,
    getMonitorMetadata,
    getMonitorValue
} from '../src/lib/monitor-adapter.js';

const require = createRequire(import.meta.url);
const MonitorState = require('scratch-vm/src/engine/tw-monitor-state.js');
const MonitorRecord = require('scratch-vm/src/engine/monitor-record.js');

test('formatMonitorValue preserves rounding, -0, NaN, Infinity, and circular objects', () => {
    assert.equal(formatMonitorValue(1.12345678), '1.123457');
    assert.equal(formatMonitorValue(-0), '-0');
    assert.equal(formatMonitorValue(0), '0');
    assert.equal(formatMonitorValue(NaN), 'NaN');
    assert.equal(formatMonitorValue(Infinity), 'Infinity');

    const circular = {};
    circular.self = circular;
    assert.equal(formatMonitorValue(circular), '{"self":"{...}"}');
});

test('monitorAdapter default export remains backwards-compatible alongside helpers', () => {
    const state = new MonitorState();
    state.set('v1', new MonitorRecord({
        id: 'v1',
        opcode: 'data_variable',
        params: {VARIABLE: 'score'},
        value: 3.14159265
    }));
    const fakeVM = {
        runtime: {
            getLabelForOpcode: () => null,
            getMonitorState: () => state
        }
    };

    assert.equal(getMonitorValue(fakeVM, 'v1'), 3.14159265);
    assert.equal(getMonitorValue(fakeVM, 'missing'), undefined);

    const meta = getMonitorMetadata({
        id: 'v1',
        spriteName: 'Sprite1',
        opcode: 'data_variable',
        params: {VARIABLE: 'score'},
        vm: fakeVM
    });
    assert.deepEqual(meta, {
        id: 'v1',
        label: 'Sprite1: score',
        category: 'data'
    });

    const adapted = monitorAdapter({
        id: 'v1',
        mode: 'default',
        spriteName: 'Sprite1',
        opcode: 'data_variable',
        params: {VARIABLE: 'score'},
        value: 3.14159265,
        vm: fakeVM
    });
    assert.deepEqual(adapted, {
        id: 'v1',
        label: 'Sprite1: score',
        category: 'data',
        value: '3.141593'
    });

    const list = ['a', 1];
    const adaptedList = monitorAdapter({
        id: 'l1',
        mode: 'list',
        spriteName: null,
        opcode: 'data_listcontents',
        params: {LIST: 'items'},
        value: list,
        vm: fakeVM
    });
    assert.equal(adaptedList.value, list);
});

test('ListViewportTracker ignores off-screen in-place mutations and detects visible row changes', () => {
    const list = ['a', 'b', 'c', 'd', 'e'];
    const tracker = new ListViewportTracker(list);
    tracker.setRenderedRange(list, 1, 3);

    assert.equal(tracker.update(list), false);

    // Off-screen rows (0 and 4) do not trigger re-render
    list[0] = 'X';
    list[4] = 'Y';
    assert.equal(tracker.update(list), false);

    // Visible row (2) triggers re-render once, then settles
    list[2] = 'Z';
    assert.equal(tracker.update(list), true);
    assert.equal(tracker.update(list), false);

    // Object.is semantics for -0 and NaN
    list[1] = 0;
    assert.equal(tracker.update(list), true);
    list[1] = -0;
    assert.equal(tracker.update(list), true);
    list[1] = NaN;
    assert.equal(tracker.update(list), true);
    list[1] = NaN;
    assert.equal(tracker.update(list), false);
});

test('ListViewportTracker detects length changes, empty lists, scrolls, and array replacement', () => {
    const list = [];
    const tracker = new ListViewportTracker(list);
    assert.equal(tracker.update(list), false);

    // Grow from empty
    list.push('first', 'second', 'third');
    assert.equal(tracker.update(list), true);
    tracker.setRenderedRange(list, 0, 1);
    assert.equal(tracker.update(list), false);

    // Scroll to rows 1..2
    tracker.setRenderedRange(list, 1, 2);
    assert.equal(tracker.update(list), false);
    list[0] = 'offscreen-now';
    assert.equal(tracker.update(list), false);
    list[2] = 'visible-now';
    assert.equal(tracker.update(list), true);

    // Shrink to empty
    list.length = 0;
    assert.equal(tracker.update(list), true);
    assert.equal(tracker.update(list), false);

    // Array replacement (e.g. slice() or delete all)
    const replaced = [];
    assert.equal(tracker.update(replaced), true);
    assert.equal(tracker.update(replaced), false);
});
