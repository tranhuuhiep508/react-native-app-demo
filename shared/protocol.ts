export const SYMBOLS = ['FPT', 'VCB', 'HPG', 'ACB', 'DGC', 'MBB', 'MWG', 'SSI', 'TCB', 'VHM', 'VIC', 'VNM'] as const;
export const RATES = [100, 1000, 5000] as const;
export const BENCHMARK_WARMUP = 10_000;
export const BENCHMARK_DURATION = 60_000;
export const STALE_AFTER = 5_000;
export const DEFAULT_PORT = 8787;

export type SymbolCode = typeof SYMBOLS[number];
export type FeedRate = typeof RATES[number];
export type Side = 'buy' | 'sell';
export type BookSide = 'bid' | 'ask';
export type Level = { price: number; quantity: number };
export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type Trade = Level & { id: number; time: number; side: Side };
export type MarketEvent =
  | ({ type: 'level'; side: BookSide } & Level)
  | ({ type: 'trade' } & Trade)
  | { type: 'shift'; amount: number };

export type Order = {
  id: string;
  symbol: SymbolCode;
  side: Side;
  price: number;
  quantity: number;
  status: 'open' | 'filled' | 'cancelled';
  fillPrice?: number;
};

export type MarketData = { bids: Level[]; asks: Level[]; candles: Candle[]; trades: Trade[] };
export type Snapshot = MarketData & { type: 'snapshot'; symbol: SymbolCode; streamId: number; sequence: number };
export type Batch = {
  type: 'batch';
  symbol: SymbolCode;
  streamId: number;
  firstSequence: number;
  events: readonly MarketEvent[];
};

export type OrderCommand =
  | { type: 'place'; requestId: string; symbol: SymbolCode; side: Side; price: number; quantity: number }
  | { type: 'cancel'; requestId: string; orderId: string };

export type ClientMessage =
  | { type: 'hello'; sessionId?: string }
  | { type: 'subscribe'; symbol: SymbolCode; streamId: number; rate: FeedRate; reseed?: boolean }
  | OrderCommand;

export type OrderResult = { type: 'orderResult'; requestId: string; order?: Order; error?: string };
export type ServerMessage =
  | { type: 'ready'; sessionId: string; resumed: boolean; orders: Order[] }
  | Snapshot
  | Batch
  | OrderResult
  | { type: 'order'; order: Order }
  | { type: 'error'; message: string };

export function isSymbol(input: unknown): input is SymbolCode {
  return SYMBOLS.some(symbol => symbol === input);
}

export function isRate(input: unknown): input is FeedRate {
  return RATES.some(rate => rate === input);
}
