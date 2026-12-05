import { BENCHMARK_DURATION, BENCHMARK_WARMUP } from './protocol.ts';
import type { FeedRate } from './protocol.ts';

export type BenchmarkResult = {
  rate: FeedRate;
  phase: 'warmup' | 'recording' | 'complete';
  elapsedMs: number;
  events: number;
  receivedPerSecond: number;
  gaps: number;
  reconnects: number;
  frameP95?: number;
  chartP95?: number;
};

function percentile95(values: number[]) {
  if (!values.length) return undefined;
  const sorted = values.slice().sort((left, right) => left - right);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

export class Benchmark {
  readonly start: number;
  readonly end: number;
  private count = 0;
  private gaps = 0;
  private reconnects = 0;
  private readonly frames: number[] = [];
  private readonly chartUpdates: number[] = [];

  constructor(readonly rate: FeedRate, now: number, warmup = BENCHMARK_WARMUP, duration = BENCHMARK_DURATION) {
    this.start = now + warmup;
    this.end = this.start + duration;
  }

  private sampling(now: number) {
    return now >= this.start && now < this.end;
  }

  events(count: number, now: number) {
    if (this.sampling(now)) this.count += count;
  }

  gap(now: number) {
    if (this.sampling(now)) this.gaps++;
  }

  reconnect(now: number) {
    if (this.sampling(now)) this.reconnects++;
  }

  frame(interval: number, now: number) {
    if (this.sampling(now)) this.frames.push(interval);
  }

  chart(delay: number, now: number) {
    if (this.sampling(now)) this.chartUpdates.push(delay);
  }

  read(now: number): BenchmarkResult {
    const elapsedMs = Math.max(0, Math.min(now, this.end) - this.start);
    return {
      rate: this.rate,
      phase: now < this.start ? 'warmup' : now < this.end ? 'recording' : 'complete',
      elapsedMs,
      events: this.count,
      receivedPerSecond: elapsedMs ? Math.round(this.count * 1000 / elapsedMs) : 0,
      gaps: this.gaps,
      reconnects: this.reconnects,
      frameP95: percentile95(this.frames),
      chartP95: percentile95(this.chartUpdates),
    };
  }
}
