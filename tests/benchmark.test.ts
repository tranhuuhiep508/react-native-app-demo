import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Benchmark } from '../shared/benchmark.ts';

test('measures only the timed sample and reports gaps, reconnects, and p95', () => {
  const benchmark = new Benchmark(1000, 100, 100, 1000);
  benchmark.events(100, 199);
  benchmark.events(600, 200);
  benchmark.events(380, 1199);
  benchmark.events(100, 1200);
  benchmark.gap(450);
  benchmark.reconnect(800);
  benchmark.frame(16, 450);
  benchmark.frame(30, 560);
  benchmark.chart(45, 550);

  assert.equal(benchmark.read(199).phase, 'warmup');
  assert.equal(benchmark.read(250).phase, 'recording');
  assert.deepEqual(benchmark.read(1300), {
    rate: 1000, phase: 'complete', elapsedMs: 1000, events: 980, receivedPerSecond: 980,
    gaps: 1, reconnects: 1, frameP95: 30, chartP95: 45,
  });
});
