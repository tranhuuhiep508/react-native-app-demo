import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createTradingServer } from '../server/trading-server.ts';
import { SYMBOLS } from '../shared/protocol.ts';
import type { ClientMessage, ServerMessage } from '../shared/protocol.ts';

type MessageType = ServerMessage['type'];

async function connect(url: string) {
  const socket = new WebSocket(url);
  const messages: ServerMessage[] = [];
  socket.addEventListener('message', event => messages.push(JSON.parse(event.data)));
  await once(socket, 'open');
  return {
    socket,
    send: (message: ClientMessage) => socket.send(JSON.stringify(message)),
    async receive<T extends MessageType>(
      type: T,
      predicate?: (message: Extract<ServerMessage, { type: T }>) => boolean,
    ): Promise<Extract<ServerMessage, { type: T }>> {
      for (let attempt = 0; attempt < 200; attempt++) {
        const index = messages.findIndex(message => message.type === type &&
          (!predicate || predicate(message as Extract<ServerMessage, { type: T }>)));
        if (index !== -1) return messages.splice(index, 1)[0] as Extract<ServerMessage, { type: T }>;
        await new Promise(resolve => setTimeout(resolve, 5));
      }
      throw new Error(`Timed out waiting for ${type}`);
    },
  };
}

test('serves real snapshot and ordered batches and switches to a fresh subscription', async () => {
  const server = createTradingServer();
  try {
    const port = await server.listen(0, '127.0.0.1');
    const health = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(health.status, 200);
    const feed = await connect(`ws://127.0.0.1:${port}/ws`);
    feed.send({ type: 'hello' });
    await feed.receive('ready');
    feed.send({ type: 'subscribe', symbol: 'FPT', streamId: 1, rate: 5000, reseed: true });
    const snapshot = await feed.receive('snapshot');
    assert.equal(snapshot.bids.length, 10);
    assert.equal(snapshot.asks.length, 10);
    assert.equal(snapshot.candles.length, 120);
    const first = await feed.receive('batch');
    const second = await feed.receive('batch');
    assert.equal(first.firstSequence, snapshot.sequence + 1);
    assert.equal(first.events.length, 100);
    assert.equal(second.firstSequence, first.firstSequence + first.events.length);

    feed.send({ type: 'subscribe', symbol: 'VCB', streamId: 2, rate: 100 });
    assert.equal((await feed.receive('snapshot')).symbol, 'VCB');
    const vcb = await feed.receive('batch', batch => batch.streamId === 2);
    assert.equal(vcb.firstSequence, 1);
    assert.equal(vcb.events.length, 2);
  } finally {
    await server.close();
  }
});

test('serves finite simulated market data for every ticker in the picker', async () => {
  assert.ok(SYMBOLS.includes('MWG'));
  const server = createTradingServer();
  try {
    const port = await server.listen(0, '127.0.0.1');
    const feed = await connect(`ws://127.0.0.1:${port}/ws`);
    feed.send({ type: 'hello' });
    await feed.receive('ready');
    for (const [index, symbol] of SYMBOLS.entries()) {
      const streamId = index + 1;
      feed.send({ type: 'subscribe', symbol, streamId, rate: 100 });
      const snapshot = await feed.receive('snapshot', message => message.streamId === streamId);
      assert.equal(snapshot.symbol, symbol);
      assert.equal(snapshot.bids.length, 10);
      assert.equal(snapshot.asks.length, 10);
      assert.equal(snapshot.candles.length, 120);
      assert.ok(snapshot.candles.every(candle => Number.isFinite(candle.close) && candle.close > 0));
      assert.ok(snapshot.trades.every(trade => Number.isFinite(trade.price) && trade.price > 0));
    }
  } finally {
    await server.close();
  }
});

test('rejects invalid orders, fills eligible limits, and resumes cancelled orders with duplicate request IDs', async () => {
  const server = createTradingServer();
  try {
    const port = await server.listen(0, '127.0.0.1');
    const url = `ws://127.0.0.1:${port}/ws`;
    const feed = await connect(url);
    feed.send({ type: 'hello' });
    const { sessionId } = await feed.receive('ready');
    feed.send({ type: 'subscribe', symbol: 'FPT', streamId: 1, rate: 1000 });
    await feed.receive('snapshot');
    const invalid = { type: 'place', requestId: 'a', symbol: 'FPT', side: 'buy', price: 1, quantity: -1 } as const;
    feed.send(invalid);
    assert.match((await feed.receive('orderResult')).error ?? '', /positive/);

    const open = { ...invalid, requestId: 'b', quantity: 5 };
    feed.send(open);
    const placed = await feed.receive('orderResult');
    assert.equal(placed.order?.status, 'open');
    if (!placed.order) throw new Error('Expected an order');
    feed.send(open);
    assert.equal((await feed.receive('orderResult')).order?.id, placed.order.id);
    feed.send({ type: 'cancel', requestId: 'c', orderId: placed.order.id });
    assert.equal((await feed.receive('orderResult')).order?.status, 'cancelled');

    feed.send({ ...open, requestId: 'd', price: 200_000 });
    const eligible = await feed.receive('orderResult');
    const filled = await feed.receive('order', update => update.order.id === eligible.order?.id);
    assert.equal(filled.order.status, 'filled');
    assert.ok(filled.order.fillPrice && filled.order.fillPrice <= 200_000);
    feed.send({ type: 'cancel', requestId: 'e', orderId: filled.order.id });
    assert.match((await feed.receive('orderResult')).error ?? '', /open orders/);

    feed.socket.close();
    await once(feed.socket, 'close');
    const resumed = await connect(url);
    resumed.send({ type: 'hello', sessionId });
    const session = await resumed.receive('ready');
    assert.equal(session.resumed, true);
    assert.equal(session.orders.length, 2);
    resumed.send(open);
    assert.equal((await resumed.receive('orderResult')).order?.status, 'cancelled');
    resumed.send({ type: 'subscribe', symbol: 'FPT', streamId: 2, rate: 100 });
    assert.equal((await resumed.receive('snapshot')).bids.length, 10);
  } finally {
    await server.close();
  }
});

test('a benchmark seed change keeps the existing market and tape position', async () => {
  const server = createTradingServer();
  try {
    const port = await server.listen(0, '127.0.0.1');
    const feed = await connect(`ws://127.0.0.1:${port}/ws`);
    feed.send({ type: 'hello' });
    await feed.receive('ready');
    feed.send({ type: 'subscribe', symbol: 'FPT', streamId: 1, rate: 5000 });
    await feed.receive('snapshot');
    const live = await feed.receive('batch', batch => batch.events.some(event => event.type === 'trade'));
    const lastTrade = live.events.findLast(event => event.type === 'trade');
    assert.ok(lastTrade);

    feed.send({ type: 'subscribe', symbol: 'FPT', streamId: 2, rate: 5000, reseed: true });
    const restarted = await feed.receive('snapshot');
    assert.ok(restarted.trades[0].id >= lastTrade.id, 'the tape must stay at or ahead of its prior position');
    assert.ok(restarted.trades[0].time >= lastTrade.time, 'the simulation clock must remain monotonic');
  } finally {
    await server.close();
  }
});
