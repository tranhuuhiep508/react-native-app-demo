import { applyMarketEvent, emptyMarket } from '../shared/market';
import type { MarketEvent, SymbolCode } from '../shared/protocol';

const instruments: Record<SymbolCode, { price: number; seed: number }> = {
  FPT: { price: 121_500, seed: 91531 },
  VCB: { price: 92_400, seed: 42331 },
  HPG: { price: 27_350, seed: 18453 },
  ACB: { price: 24_100, seed: 37631 },
  DGC: { price: 96_500, seed: 36833 },
  MBB: { price: 27_600, seed: 68821 },
  MWG: { price: 64_300, seed: 59009 },
  SSI: { price: 31_250, seed: 20627 },
  TCB: { price: 34_550, seed: 22381 },
  VHM: { price: 61_600, seed: 93139 },
  VIC: { price: 54_400, seed: 47149 },
  VNM: { price: 60_900, seed: 75401 },
};
const START = Date.UTC(2026, 0, 12, 2);
const TICK_SIZE = 50;

export function createSimulator(symbol: SymbolCode) {
  const market = emptyMarket();
  const instrument = instruments[symbol];
  let seed = instrument.seed;
  let price = instrument.price;
  let time = START;
  let tradeId = 0;

  function random(max: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * max);
  }

  for (let offset = 119; offset >= 0; offset--) {
    const open = price;
    const close = open + (random(9) - 4) * TICK_SIZE;
    market.candles.push({
      time: START / 1000 - offset * 60,
      open,
      close,
      high: Math.max(open, close) + (1 + random(4)) * TICK_SIZE,
      low: Math.min(open, close) - (1 + random(4)) * TICK_SIZE,
      volume: 50_000 + random(250_000),
    });
    price = close;
  }

  function bookPrice(side: 'bid' | 'ask', index: number) {
    return price + (side === 'bid' ? -1 : 1) * (index + 1) * TICK_SIZE;
  }

  for (let index = 0; index < 10; index++) {
    market.bid.set(bookPrice('bid', index), 100 * (10 + random(150) + index * 8));
    market.ask.set(bookPrice('ask', index), 100 * (10 + random(150) + index * 8));
  }

  for (let index = 0; index < 16; index++) {
    const side = random(2) ? 'buy' : 'sell';
    market.trades.unshift({
      id: ++tradeId, time: time - (16 - index) * 2_000, side,
      price: bookPrice(side === 'buy' ? 'ask' : 'bid', random(3)),
      quantity: 100 * (1 + random(24)),
    });
  }

  return {
    market,
    reseed() { seed = instrument.seed; },
    advance(count: number, tickMs: number): MarketEvent[] {
      time += tickMs;
      const events: MarketEvent[] = [];
      for (let index = 0; index < count; index++) {
        const action = random(400);
        let event: MarketEvent;
        if (action < 2 && price > 1_000) {
          const amount = (action ? 1 : -1) * TICK_SIZE;
          price += amount;
          event = { type: 'shift', amount };
        } else if (action < 84) {
          const side = random(2) ? 'buy' : 'sell';
          event = {
            type: 'trade', id: ++tradeId, time, side,
            price: bookPrice(side === 'buy' ? 'ask' : 'bid', 0),
            quantity: 100 * (1 + random(48)),
          };
        } else {
          const side = random(2) ? 'bid' : 'ask';
          const depth = random(10);
          event = {
            type: 'level', side, price: bookPrice(side, depth), quantity: 100 * (10 + random(150) + depth * 8),
          };
        }
        applyMarketEvent(market, event);
        events.push(event);
      }
      return events;
    },
  };
}
