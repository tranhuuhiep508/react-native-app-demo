import { parseArgs } from 'node:util';
import { WebSocket } from 'ws';
import { Benchmark } from '../shared/benchmark';
import { isRate, isSymbol, STALE_AFTER } from '../shared/protocol';
import type { ClientMessage, ServerMessage } from '../shared/protocol';

const { values } = parseArgs({
  options: {
    url: { type: 'string', default: 'ws://127.0.0.1:8787/ws' },
    symbol: { type: 'string', default: 'FPT' },
    rate: { type: 'string', default: '1000' },
    warmup: { type: 'string', default: '10' },
    seconds: { type: 'string', default: '60' },
  },
});

const rate = Number(values.rate);
const symbol = values.symbol;
const warmup = Number(values.warmup) * 1000;
const duration = Number(values.seconds) * 1000;
if (!isRate(rate) || !isSymbol(symbol) || !Number.isFinite(warmup) || warmup < 0 ||
    !Number.isFinite(duration) || duration <= 0) {
  throw new Error('Use a supported --rate and --symbol, a non-negative --warmup, and positive --seconds.');
}

const socket = new WebSocket(values.url, { handshakeTimeout: STALE_AFTER });
let benchmark: Benchmark | undefined;
let expected = 0;
let bytes = 0;
let streamId = 1;
let done = false;
let finishTimer: ReturnType<typeof setTimeout> | undefined;
let staleTimer: ReturnType<typeof setTimeout> | undefined;

function exit(error?: string) {
  if (done) return;
  done = true;
  clearTimeout(finishTimer);
  clearTimeout(staleTimer);
  if (error) {
    console.error(error);
    process.exitCode = 1;
  }
  socket.terminate();
}

function watchFeed() {
  clearTimeout(staleTimer);
  staleTimer = setTimeout(() => exit('The socket stopped delivering market data.'), STALE_AFTER);
}

function send(message: ClientMessage) {
  socket.send(JSON.stringify(message));
}

socket.on('open', () => {
  watchFeed();
  send({ type: 'hello' });
});
socket.on('error', error => exit(error.message));
socket.on('close', () => exit('Socket closed before the sample finished.'));
socket.on('message', raw => {
  const message = JSON.parse(raw.toString()) as ServerMessage;
  const now = performance.now();
  if (message.type === 'ready') {
    send({ type: 'subscribe', symbol, streamId, rate, reseed: true });
  } else if (message.type === 'snapshot' && message.streamId === streamId) {
    watchFeed();
    expected = message.sequence + 1;
    if (benchmark) return;
    const sample = new Benchmark(rate, now, warmup, duration);
    benchmark = sample;
    finishTimer = setTimeout(() => {
      const result = sample.read(sample.end);
      console.log(JSON.stringify({ url: values.url, symbol, ...result, bytes }, null, 2));
      if (result.gaps || result.receivedPerSecond < rate * 0.95) process.exitCode = 1;
      exit();
    }, warmup + duration);
  } else if (message.type === 'batch' && message.streamId === streamId && benchmark) {
    watchFeed();
    if (message.firstSequence !== expected) {
      benchmark.gap(now);
      send({ type: 'subscribe', symbol, streamId: ++streamId, rate });
      return;
    }
    expected += message.events.length;
    benchmark.events(message.events.length, now);
    if (now >= benchmark.start && now < benchmark.end) {
      bytes += Array.isArray(raw) ? raw.reduce((size, chunk) => size + chunk.length, 0) : raw.byteLength;
    }
  }
});
