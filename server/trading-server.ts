import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { marketSnapshot } from '../shared/market';
import { isRate, isSymbol } from '../shared/protocol';
import type {
  ClientMessage, FeedRate, Order, OrderCommand, OrderResult, ServerMessage, SymbolCode, Trade,
} from '../shared/protocol';
import { createSimulator } from './simulator';

const TICK_MS = 20;
const SEND_LIMIT = 512 * 1024;
const SESSION_TTL = 15 * 60_000;
type Subscription = { symbol: SymbolCode; rate: FeedRate; streamId: number; sequence: number };
type Session = {
  id: string;
  markets: Map<SymbolCode, ReturnType<typeof createSimulator>>;
  orders: Map<string, Order>;
  openOrders: Map<string, Order>;
  results: Map<string, OrderResult>;
  socket?: WebSocket;
  disconnectedAt: number;
};

function send(socket: WebSocket, message: ServerMessage) {
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > SEND_LIMIT) {
    socket.terminate();
    return;
  }
  socket.send(JSON.stringify(message));
}

function getMarket(session: Session, symbol: SymbolCode) {
  const existing = session.markets.get(symbol);
  if (existing) return existing;
  const market = createSimulator(symbol);
  session.markets.set(symbol, market);
  return market;
}

function processOrder(session: Session, command: OrderCommand): OrderResult {
  const prior = session.results.get(command.requestId);
  if (prior) {
    return prior.order ? { ...prior, order: session.orders.get(prior.order.id) } : prior;
  }

  const result: OrderResult = { type: 'orderResult', requestId: command.requestId };
  if (command.type === 'place') {
    if (!isSymbol(command.symbol) || (command.side !== 'buy' && command.side !== 'sell') ||
      !Number.isSafeInteger(command.price) || command.price <= 0 ||
      !Number.isSafeInteger(command.quantity) || command.quantity <= 0) {
      result.error = 'Use a supported symbol, a buy or sell side, and positive whole numbers for price and shares.';
    } else {
      const order: Order = {
        id: randomUUID(), symbol: command.symbol, side: command.side, price: command.price,
        quantity: command.quantity, status: 'open',
      };
      getMarket(session, order.symbol);
      session.orders.set(order.id, order);
      session.openOrders.set(order.id, order);
      result.order = order;
    }
  } else {
    const order = session.openOrders.get(command.orderId);
    if (!order) {
      result.error = 'Only open orders can be cancelled.';
      result.order = session.orders.get(command.orderId);
    } else {
      const cancelled: Order = { ...order, status: 'cancelled' };
      session.orders.set(order.id, cancelled);
      session.openOrders.delete(order.id);
      result.order = cancelled;
    }
  }
  session.results.set(command.requestId, result);
  return result;
}

function matchOrders(session: Session, socket: WebSocket, symbol: SymbolCode, trade: Trade) {
  for (const order of session.openOrders.values()) {
    if (order.symbol !== symbol) continue;
    const eligible = order.side === 'buy' ? trade.price <= order.price : trade.price >= order.price;
    if (!eligible) continue;
    const filled: Order = { ...order, status: 'filled', fillPrice: trade.price };
    session.orders.set(order.id, filled);
    session.openOrders.delete(order.id);
    send(socket, { type: 'order', order: filled });
  }
}

export function createTradingServer() {
  const sessions = new Map<string, Session>();
  const subscriptions = new Map<WebSocket, Subscription>();
  const heartbeat = new Set<WebSocket>();
  const http = createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (request.method === 'GET' && request.url === '/health') {
      response.end(JSON.stringify({ status: 'ok', feed: 'simulated' }));
      return;
    }
    response.writeHead(404).end(JSON.stringify({ error: 'Route not found' }));
  });
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 8 * 1024, perMessageDeflate: false });

  wss.on('connection', socket => {
    let session: Session | undefined;
    heartbeat.add(socket);
    socket.on('pong', () => heartbeat.add(socket));
    socket.on('error', () => socket.terminate());
    socket.on('close', () => {
      heartbeat.delete(socket);
      subscriptions.delete(socket);
      if (session?.socket === socket) {
        session.socket = undefined;
        session.disconnectedAt = Date.now();
      }
    });
    socket.on('message', raw => {
      let message: ClientMessage;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        send(socket, { type: 'error', message: 'Expected a JSON message.' });
        return;
      }
      if (!message || typeof message !== 'object') return;
      if (message.type === 'hello' && !session) {
        const previous = message.sessionId ? sessions.get(message.sessionId) : undefined;
        session = previous ?? {
          id: randomUUID(), markets: new Map(), orders: new Map(), openOrders: new Map(),
          results: new Map(), disconnectedAt: 0,
        };
        if (session.socket) session.socket.terminate();
        session.socket = socket;
        sessions.set(session.id, session);
        send(socket, { type: 'ready', sessionId: session.id, resumed: Boolean(previous), orders: [...session.orders.values()].reverse() });
        return;
      }
      if (!session || session.socket !== socket) return;

      if (message.type === 'subscribe' && isSymbol(message.symbol) && isRate(message.rate) &&
        Number.isSafeInteger(message.streamId) && message.streamId > 0) {
        const market = getMarket(session, message.symbol);
        if (message.reseed === true) market.reseed();
        const { symbol, streamId, rate } = message;
        subscriptions.set(socket, { symbol, streamId, rate, sequence: 0 });
        send(socket, { type: 'snapshot', symbol, streamId, sequence: 0, ...marketSnapshot(market.market) });
      } else if ((message.type === 'place' || message.type === 'cancel') &&
        typeof message.requestId === 'string' && message.requestId.length > 0 && message.requestId.length <= 64) {
        send(socket, processOrder(session, message));
      } else {
        send(socket, { type: 'error', message: 'Unsupported market or order command.' });
      }
    });
  });

  const tick = setInterval(() => {
    for (const session of sessions.values()) {
      const socket = session.socket;
      if (!socket || socket.readyState !== WebSocket.OPEN) continue;
      const subscription = subscriptions.get(socket);
      if (!subscription) continue;
      const { symbol, rate, streamId } = subscription;
      const events = getMarket(session, symbol).advance(rate * TICK_MS / 1000, TICK_MS);
      send(socket, { type: 'batch', symbol, streamId, firstSequence: subscription.sequence + 1, events });
      subscription.sequence += events.length;

      if (session.openOrders.size === 0) continue;
      for (const event of events) {
        if (event.type === 'trade') matchOrders(session, socket, symbol, event);
      }
      const otherSymbols = new Set(Array.from(session.openOrders.values(), order => order.symbol));
      otherSymbols.delete(symbol);
      for (const other of otherSymbols) {
        for (const event of getMarket(session, other).advance(2, TICK_MS)) {
          if (event.type === 'trade') matchOrders(session, socket, other, event);
        }
      }
    }
  }, TICK_MS);

  const sweep = setInterval(() => {
    for (const socket of wss.clients) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      if (heartbeat.delete(socket)) socket.ping();
      else socket.terminate();
    }
    for (const [id, session] of sessions) {
      if (!session.socket && Date.now() - session.disconnectedAt >= SESSION_TTL) sessions.delete(id);
    }
  }, 15_000);

  return {
    listen(port: number, host: string): Promise<number> {
      return new Promise((resolve, reject) => {
        http.once('error', reject);
        http.listen(port, host, () => {
          http.off('error', reject);
          const address = http.address();
          if (!address || typeof address === 'string') reject(new Error('Expected a TCP address.'));
          else resolve(address.port);
        });
      });
    },
    async close() {
      clearInterval(tick);
      clearInterval(sweep);
      for (const socket of wss.clients) socket.terminate();
      await Promise.all([
        new Promise<void>(resolve => wss.close(() => resolve())),
        new Promise<void>(resolve => http.close(() => resolve())),
      ]);
    },
  };
}
