import type { MarketFrame } from '../trading-client';

export type MarketChartProps = {
  frame?: MarketFrame;
  onApplied: (frame: MarketFrame) => void;
};
