import { useEffect, useRef } from 'react';
import type { MarketFrame } from '../trading-client';
import { mountChart } from './runtime';
import type { MarketChartProps } from './types';
import { chartChange } from './updates';

export function MarketChart({ frame, onApplied }: MarketChartProps) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<ReturnType<typeof mountChart> | undefined>(undefined);
  const last = useRef<MarketFrame | undefined>(undefined);

  useEffect(() => {
    if (!container.current) return;
    chart.current = mountChart(container.current);
    return () => {
      chart.current?.remove();
      chart.current = undefined;
      last.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (!chart.current || !frame) return;
    const change = chartChange(last.current, frame);
    if (!change) return;
    chart.current.apply(change);
    last.current = frame;
    requestAnimationFrame(() => onApplied(frame));
  }, [frame, onApplied]);

  return <div ref={container} aria-label="Candlestick and volume chart" style={{ width: '100%', height: '100%', minWidth: 0 }} />;
}
