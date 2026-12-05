import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chartChange } from '../src/chart/updates.ts';
import type { Candle } from '../shared/protocol.ts';

const minute: Candle = { time: 60, open: 100, close: 101, high: 101, low: 100, volume: 10 };
const changed = { ...minute, close: 102, high: 102, volume: 15 };
const next = { ...minute, time: 120 };

test('incrementally sends the closed minute and the new minute after a coalesced update', () => {
  const previous = { streamId: 1, revision: 1, candles: [minute] };
  const current = { streamId: 1, revision: 3, candles: [changed, next] };
  assert.deepEqual(chartChange(previous, current), { type: 'update', revision: 3, candles: [changed, next] });
  assert.deepEqual(chartChange(current, { ...current, revision: 4 }), undefined);
});

test('replaces history for a new subscription or if the renderer fell outside the retained history', () => {
  const previous = { streamId: 1, revision: 1, candles: [minute] };
  assert.deepEqual(chartChange(previous, { ...previous, streamId: 2, revision: 2 }), {
    type: 'replace', revision: 2, candles: [minute],
  });
  assert.deepEqual(chartChange(previous, { ...previous, revision: 3, candles: [next] }), {
    type: 'replace', revision: 3, candles: [next],
  });
});
