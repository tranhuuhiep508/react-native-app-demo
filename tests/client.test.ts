import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { WebSocketServer } from 'ws';
import type { WebSocket as ServerSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '../shared/protocol';
import { TradingClient } from '../src/trading-client';

test('client requests a new snapshot on a sequence gap and resumes the same session on reconnect', { timeout: 5000 }, async () => {
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  await once(wss, 'listening');
  const address = wss.address();
  assert.ok(address && typeof address !== 'string');
  const client = new TradingClient(`ws://127.0.0.1:${address.port}`);
  const statuses: string[] = [];
  const unsubscribe = client.subscribe(() => statuses.push(client.getSnapshot().connection));
  const hellos: (string | undefined)[] = [];
  let subscribed = 0;
  let peer: ServerSocket | undefined;
  let streamId = 0;

  wss.on('connection', socket => {
    peer = socket;
    socket.on('message', raw => {
      const message = JSON.parse(raw.toString()) as ClientMessage;
      if (message.type === 'hello') {
        hellos.push(message.sessionId);
        send({ type: 'ready', sessionId: 'existing-session', resumed: hellos.length === 2, orders: [] });
      } else if (message.type === 'subscribe') {
        streamId = message.streamId;
        subscribed++;
        send({
          type: 'snapshot', symbol: message.symbol, streamId, sequence: 0,
          bids: [{ price: subscribed * 100, quantity: 10 }], asks: [], candles: [], trades: [],
        });
      }
    });
  });

  function send(message: ServerMessage) {
    peer?.send(JSON.stringify(message));
  }

  async function waitForPrice(price: number) {
    for (let attempt = 0; attempt < 150; attempt++) {
      const state = client.getSnapshot();
      if (state.connection === 'live' && state.market?.bids[0]?.price === price) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error(`Client did not restore the bid at ${price}`);
  }

  try {
    client.start();
    await waitForPrice(100);
    send({ type: 'batch', symbol: 'FPT', streamId, firstSequence: 2, events: [{ type: 'level', side: 'bid', price: 999, quantity: 1 }] });
    await waitForPrice(200);
    assert.ok(statuses.includes('stale'));
    peer?.terminate();
    await waitForPrice(300);
    assert.ok(statuses.includes('reconnecting'));
    assert.deepEqual(hellos, [undefined, 'existing-session']);
  } finally {
    unsubscribe();
    client.stop();
    const closed = once(wss, 'close');
    for (const socket of wss.clients) socket.terminate();
    wss.close();
    await closed;
  }
});
