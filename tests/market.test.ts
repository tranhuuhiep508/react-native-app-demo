import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyMarket, applyMarketEvent, marketSnapshot, restoreMarket, applyBatch } from '../shared/market.ts';

test('book snapshot sorts bids and asks and removes empty levels', () => {
  const market = emptyMarket();
  applyMarketEvent(market, { type: 'level', side: 'bid', price: 100, quantity: 8 });
  applyMarketEvent(market, { type: 'level', side: 'bid', price: 102, quantity: 9 });
  applyMarketEvent(market, { type: 'level', side: 'ask', price: 105, quantity: 7 });
  applyMarketEvent(market, { type: 'level', side: 'ask', price: 104, quantity: 6 });
  applyMarketEvent(market, { type: 'level', side: 'ask', price: 105, quantity: 0 });
  const { bids, asks } = marketSnapshot(market);
  assert.deepEqual(bids, [{ price: 102, quantity: 9 }, { price: 100, quantity: 8 }]);
  assert.deepEqual(asks, [{ price: 104, quantity: 6 }]);
});

test('trade events form OHLC and volume and create a fresh minute', () => {
  const market = emptyMarket();
  applyMarketEvent(market, { type: 'trade', id: 1, time: 60_000, price: 100, quantity: 5, side: 'buy' });
  applyMarketEvent(market, { type: 'trade', id: 2, time: 62_000, price: 102, quantity: 3, side: 'buy' });
  applyMarketEvent(market, { type: 'trade', id: 3, time: 64_000, price: 99, quantity: 2, side: 'sell' });
  applyMarketEvent(market, { type: 'trade', id: 4, time: 120_000, price: 101, quantity: 1, side: 'buy' });
  assert.deepEqual(marketSnapshot(market).candles, [
    { time: 60, open: 100, high: 102, low: 99, close: 99, volume: 10 },
    { time: 120, open: 101, high: 101, low: 101, close: 101, volume: 1 },
  ]);
});

test('rejects gaps and stale subscriptions without applying any events, then accepts a new snapshot', () => {
  const view = restoreMarket({ type: 'snapshot', symbol: 'FPT', streamId: 3, sequence: 4, bids: [], asks: [], candles: [], trades: [] });
  const event = { type: 'level', side: 'bid', price: 100, quantity: 8 } as const;
  const batch = { type: 'batch', symbol: 'FPT', streamId: 3, firstSequence: 5, events: [event] } as const;
  assert.equal(applyBatch(view, { ...batch, streamId: 2 }), 'ignored');
  assert.equal(applyBatch(view, { ...batch, firstSequence: 6 }), 'gap');
  assert.deepEqual(marketSnapshot(view.market).bids, []);
  assert.equal(applyBatch(view, batch), 'applied');
  assert.equal(applyBatch(view, batch), 'ignored');
  assert.deepEqual(marketSnapshot(view.market).bids, [{ price: 100, quantity: 8 }]);
  const refreshed = restoreMarket({
    type: 'snapshot', symbol: 'FPT', streamId: 4, sequence: 0,
    bids: [{ price: 101, quantity: 9 }], asks: [], candles: [], trades: [],
  });
  assert.equal(applyBatch(refreshed, batch), 'ignored');
  assert.deepEqual(marketSnapshot(refreshed.market).bids, [{ price: 101, quantity: 9 }]);
});
