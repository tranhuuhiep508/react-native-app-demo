import type { Batch, BookSide, Candle, MarketData, MarketEvent, Snapshot, SymbolCode, Trade } from './protocol.ts';

export const BOOK_DEPTH = 10;
const CANDLE_LIMIT = 120;
const TRADE_LIMIT = 30;

export type Market = {
  bid: Map<number, number>;
  ask: Map<number, number>;
  candles: Candle[];
  trades: Trade[];
};

type Stream = { market: Market; symbol: SymbolCode; streamId: number; sequence: number };

export function emptyMarket(): Market {
  return { bid: new Map(), ask: new Map(), candles: [], trades: [] };
}

function shiftBook(levels: Map<number, number>, amount: number) {
  return new Map(Array.from(levels, ([price, quantity]) => [price + amount, quantity]));
}

export function applyMarketEvent(market: Market, event: MarketEvent) {
  switch (event.type) {
    case 'level': {
      const levels = market[event.side];
      if (event.quantity === 0) levels.delete(event.price);
      else levels.set(event.price, event.quantity);
      break;
    }
    case 'shift':
      market.bid = shiftBook(market.bid, event.amount);
      market.ask = shiftBook(market.ask, event.amount);
      break;
    case 'trade': {
      const { id, time, price, quantity, side } = event;
      market.trades.unshift({ id, time, price, quantity, side });
      if (market.trades.length > TRADE_LIMIT) market.trades.pop();
      const minute = Math.floor(time / 60_000) * 60;
      const last = market.candles.at(-1);
      if (last?.time === minute) {
        market.candles[market.candles.length - 1] = {
          ...last, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price, volume: last.volume + quantity,
        };
      } else {
        market.candles.push({ time: minute, open: price, high: price, low: price, close: price, volume: quantity });
        if (market.candles.length > CANDLE_LIMIT) market.candles.shift();
      }
      break;
    }
  }
}

export function marketSnapshot(market: Market): MarketData {
  const levels = (side: BookSide) => Array.from(market[side], ([price, quantity]) => ({ price, quantity }))
    .sort((left, right) => side === 'bid' ? right.price - left.price : left.price - right.price)
    .slice(0, BOOK_DEPTH);
  return { bids: levels('bid'), asks: levels('ask'), candles: market.candles.slice(), trades: market.trades.slice() };
}

export function restoreMarket(snapshot: Snapshot): Stream {
  return {
    symbol: snapshot.symbol,
    streamId: snapshot.streamId,
    sequence: snapshot.sequence,
    market: {
      bid: new Map(snapshot.bids.map(level => [level.price, level.quantity])),
      ask: new Map(snapshot.asks.map(level => [level.price, level.quantity])),
      candles: snapshot.candles.slice(),
      trades: snapshot.trades.slice(),
    },
  };
}

export function applyBatch(stream: Stream, batch: Batch): 'ignored' | 'gap' | 'applied' {
  if (stream.streamId !== batch.streamId || stream.symbol !== batch.symbol || batch.events.length === 0) return 'ignored';
  const lastSequence = batch.firstSequence + batch.events.length - 1;
  if (lastSequence <= stream.sequence) return 'ignored';
  if (batch.firstSequence !== stream.sequence + 1) return 'gap';
  for (const event of batch.events) applyMarketEvent(stream.market, event);
  stream.sequence = lastSequence;
  return 'applied';
}
