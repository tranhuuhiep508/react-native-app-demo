import type { Candle } from '../../shared/protocol';

type ChartFrame = { streamId: number; revision: number; candles: Candle[] };
export type ChartChange = { type: 'replace' | 'update'; revision: number; candles: Candle[] };

export function chartChange(previous: ChartFrame | undefined, current: ChartFrame): ChartChange | undefined {
  const { revision, candles } = current;
  const previousCandle = previous?.candles.at(-1);
  if (previous?.streamId !== current.streamId || !previousCandle) {
    return { type: 'replace', revision, candles };
  }
  const lastIndex = candles.findIndex(candle => candle.time === previousCandle.time);
  if (lastIndex < 0) return { type: 'replace', revision, candles };
  const start = candles[lastIndex] === previousCandle ? lastIndex + 1 : lastIndex;
  return start < candles.length ? { type: 'update', revision, candles: candles.slice(start) } : undefined;
}
