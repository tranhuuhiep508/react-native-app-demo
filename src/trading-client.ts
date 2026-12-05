import { Benchmark } from '../shared/benchmark';
import type { BenchmarkResult } from '../shared/benchmark';
import { applyBatch, marketSnapshot, restoreMarket } from '../shared/market';
import { STALE_AFTER } from '../shared/protocol';
import type {
  ClientMessage, FeedRate, MarketData, Order, OrderCommand, ServerMessage, Side, SymbolCode,
} from '../shared/protocol';

export type MarketFrame = MarketData & { streamId: number; revision: number; publishedAt: number };
type Connection = 'connecting' | 'loading' | 'live' | 'stale' | 'reconnecting';

type TradingView = {
  symbol: SymbolCode;
  rate: FeedRate;
  connection: Connection;
  market?: MarketFrame;
  orders: Order[];
  feedRate: number;
  pending: number;
  error?: string;
  benchmarkStarting: boolean;
  benchmark?: BenchmarkResult;
};

const PUBLISH_MS = 100;

export class TradingClient {
  private state: TradingView = {
    symbol: 'FPT', rate: 100, connection: 'connecting', orders: [], feedRate: 0, pending: 0, benchmarkStarting: false,
  };
  private listeners = new Set<() => void>();
  private socket?: WebSocket;
  private sessionId?: string;
  private stream?: ReturnType<typeof restoreMarket>;
  private streamId = 0;
  private revision = 0;
  private commandCount = 0;
  private waitingFor = new Map<string, OrderCommand>();
  private dirty = false;
  private ready = false;
  private active = false;
  private reconnectDelay = 500;
  private lastPacket = 0;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private publishTimer?: ReturnType<typeof setInterval>;
  private rateTime = 0;
  private rateEvents = 0;
  private benchmark?: Benchmark;
  private benchmarkRequest?: number;
  private frameHandle?: number;
  private lastFrame?: number;

  constructor(readonly url: string) {}

  getSnapshot = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private update(patch: Partial<TradingView>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  start = () => {
    if (this.active) return;
    this.active = true;
    this.rateTime = performance.now();
    this.publishTimer = setInterval(this.publish, PUBLISH_MS);
    this.open();
  };

  stop = () => {
    this.active = false;
    clearInterval(this.publishTimer);
    clearTimeout(this.reconnectTimer);
    if (this.frameHandle !== undefined) cancelAnimationFrame(this.frameHandle);
    this.frameHandle = undefined;
    this.benchmark = undefined;
    this.benchmarkRequest = undefined;
    this.ready = false;
    this.stream = undefined;
    this.dirty = false;
    const socket = this.socket;
    this.socket = undefined;
    socket?.close();
  };

  private open() {
    this.lastPacket = performance.now();
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url);
    } catch {
      this.update({ connection: 'reconnecting', error: 'Check the configured WebSocket URL.' });
      this.scheduleReconnect();
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.send({ type: 'hello', sessionId: this.sessionId });
    };
    socket.onmessage = event => {
      if (this.socket !== socket || typeof event.data !== 'string') return;
      let message: ServerMessage;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      this.receive(message);
    };
    socket.onerror = () => {
      if (this.socket === socket) this.disconnected();
    };
    socket.onclose = () => {
      if (this.socket === socket) this.disconnected();
    };
  }

  private disconnected() {
    if (this.ready) this.benchmark?.reconnect(performance.now());
    const socket = this.socket;
    this.socket = undefined;
    socket?.close();
    this.ready = false;
    this.stream = undefined;
    this.dirty = false;
    this.rateEvents = 0;
    this.update({ connection: 'reconnecting', feedRate: 0 });
    this.scheduleReconnect();
  }

  private scheduleReconnect() {
    if (!this.active) return;
    const delay = this.reconnectDelay;
    this.reconnectDelay = Math.min(delay * 2, 5000);
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.open(), delay);
  }

  private send(message: ClientMessage) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  private requestMarket(reseed = false) {
    this.stream = undefined;
    this.dirty = false;
    this.rateEvents = 0;
    this.rateTime = performance.now();
    if (this.ready) {
      if (this.state.benchmarkStarting) this.benchmarkRequest = this.streamId + 1;
      this.lastPacket = performance.now();
      this.send({ type: 'subscribe', symbol: this.state.symbol, rate: this.state.rate, streamId: ++this.streamId, reseed });
    }
  }

  private receive(message: ServerMessage) {
    const now = performance.now();
    switch (message.type) {
      case 'ready': {
        const sessionExpired = Boolean(this.sessionId) && !message.resumed;
        this.sessionId = message.sessionId;
        this.ready = true;
        if (sessionExpired) this.waitingFor.clear();
        this.update({
          orders: message.orders, pending: this.waitingFor.size,
          error: sessionExpired ? 'The paper session expired. A new session is open.' : undefined,
        });
        this.requestMarket(this.state.benchmarkStarting);
        for (const command of this.waitingFor.values()) this.send(command);
        break;
      }
      case 'snapshot':
        if (message.streamId !== this.streamId || message.symbol !== this.state.symbol) return;
        this.lastPacket = now;
        this.reconnectDelay = 500;
        this.stream = restoreMarket(message);
        if (this.benchmarkRequest === message.streamId) {
          this.benchmark = new Benchmark(this.state.rate, now);
          this.benchmarkRequest = undefined;
          this.lastFrame = undefined;
          this.update({ benchmarkStarting: false, benchmark: this.benchmark.read(now) });
          this.frameHandle = requestAnimationFrame(this.measureFrame);
        }
        this.update({ connection: 'live' });
        this.publishMarket(now);
        break;
      case 'batch': {
        if (!this.stream) return;
        const result = applyBatch(this.stream, message);
        if (result === 'applied') {
          this.lastPacket = now;
          this.benchmark?.events(message.events.length, now);
          this.rateEvents += message.events.length;
          this.dirty = true;
        } else if (result === 'gap') {
          this.benchmark?.gap(now);
          this.update({ connection: 'stale', feedRate: 0 });
          this.requestMarket();
        }
        break;
      }
      case 'orderResult':
        this.waitingFor.delete(message.requestId);
        this.update({ pending: this.waitingFor.size, error: message.error });
        if (message.order) this.upsertOrder(message.order);
        break;
      case 'order':
        this.upsertOrder(message.order);
        break;
      case 'error':
        this.update({ error: message.message });
        break;
    }
  }

  private upsertOrder(order: Order) {
    const orders = this.state.orders;
    this.update({
      orders: orders.some(existing => existing.id === order.id)
        ? orders.map(existing => existing.id === order.id ? order : existing) : [order, ...orders],
    });
  }

  private publish = () => {
    const now = performance.now();
    if (this.socket && now - this.lastPacket >= STALE_AFTER) this.disconnected();
    if (this.dirty && this.stream) this.publishMarket(now);
    if (now - this.rateTime >= 1000) {
      const feedRate = Math.round(this.rateEvents * 1000 / (now - this.rateTime));
      this.rateTime = now;
      this.rateEvents = 0;
      const benchmark = this.state.benchmark?.phase === 'complete' ? this.state.benchmark : this.benchmark?.read(now);
      if (feedRate !== this.state.feedRate || (benchmark && this.state.benchmark?.phase !== 'complete')) {
        this.update({ feedRate, benchmark });
      }
    }
  };

  private publishMarket(now: number) {
    if (!this.stream) return;
    this.dirty = false;
    this.update({
      market: {
        ...marketSnapshot(this.stream.market), streamId: this.stream.streamId, revision: ++this.revision, publishedAt: now,
      },
    });
  }

  private measureFrame = () => {
    const now = performance.now();
    if (!this.benchmark || now >= this.benchmark.end) return;
    if (this.lastFrame !== undefined) this.benchmark.frame(now - this.lastFrame, now);
    this.lastFrame = now;
    this.frameHandle = requestAnimationFrame(this.measureFrame);
  };

  acknowledgeChart = (frame: MarketFrame) => {
    const now = performance.now();
    if (this.benchmark && frame.publishedAt >= this.benchmark.start) {
      this.benchmark.chart(now - frame.publishedAt, now);
    }
  };

  private benchmarking() {
    return this.state.benchmarkStarting || (this.benchmark !== undefined && performance.now() < this.benchmark.end);
  }

  selectSymbol = (symbol: SymbolCode) => {
    if (symbol === this.state.symbol || this.benchmarking()) return;
    this.update({ symbol, market: undefined, feedRate: 0, connection: this.ready ? 'loading' : this.state.connection });
    this.requestMarket();
  };

  selectRate = (rate: FeedRate) => {
    if (rate === this.state.rate || this.benchmarking()) return;
    this.update({ rate, feedRate: 0, connection: this.ready ? 'loading' : this.state.connection });
    this.requestMarket();
  };

  startBenchmark = () => {
    if (this.state.connection !== 'live' || this.benchmarking()) return;
    this.benchmark = undefined;
    this.update({ benchmarkStarting: true, benchmark: undefined, connection: 'loading', feedRate: 0 });
    this.requestMarket(true);
  };

  stopBenchmark = () => {
    this.benchmark = undefined;
    this.benchmarkRequest = undefined;
    if (this.frameHandle !== undefined) cancelAnimationFrame(this.frameHandle);
    this.frameHandle = undefined;
    this.update({ benchmark: undefined, benchmarkStarting: false });
  };

  private sendOrder(command: OrderCommand) {
    if (this.state.connection !== 'live') return;
    this.waitingFor.set(command.requestId, command);
    this.update({ pending: this.waitingFor.size, error: undefined });
    this.send(command);
  }

  placeOrder = (side: Side, price: number, quantity: number) => {
    this.sendOrder({ type: 'place', requestId: String(++this.commandCount), symbol: this.state.symbol, side, price, quantity });
  };

  cancelOrder = (orderId: string) => {
    this.sendOrder({ type: 'cancel', requestId: String(++this.commandCount), orderId });
  };
}
