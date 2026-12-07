import { CandlestickSeries, ColorType, CrosshairMode, HistogramSeries, createChart } from 'lightweight-charts';
import type { Time, UTCTimestamp } from 'lightweight-charts';
import type { Candle } from '../../shared/protocol';
import type { ChartChange } from './updates';

const UP = '#22D39A';
const DOWN = '#FB5A73';
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
const priceFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function mountChart(container: HTMLDivElement) {
  const chart = createChart(container, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: '#0F1623' },
      textColor: '#7C8EA8',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      fontSize: 11,
      attributionLogo: true,
    },
    grid: { vertLines: { color: '#172133' }, horzLines: { color: '#172133' } },
    rightPriceScale: { borderColor: '#1E2B40', scaleMargins: { top: 0.09, bottom: 0.22 }, minimumWidth: 66 },
    timeScale: {
      borderColor: '#1E2B40',
      timeVisible: true,
      secondsVisible: false,
      rightOffset: 4,
      tickMarkFormatter: (time: Time) => typeof time === 'number' ? timeFormat.format(time * 1000) : null,
    },
    localization: {
      priceFormatter: (price: number) => priceFormat.format(price),
      timeFormatter: (time: UTCTimestamp) => timeFormat.format(time * 1000),
    },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: { color: '#475569', labelBackgroundColor: '#1E293B' },
      horzLine: { color: '#475569', labelBackgroundColor: '#1E293B' },
    },
    handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
  });
  const price = chart.addSeries(CandlestickSeries, {
    upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false,
    priceFormat: { type: 'price', precision: 0, minMove: 1 }, priceLineColor: '#3B82F6',
  });
  const volume = chart.addSeries(HistogramSeries, {
    priceScaleId: '', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false,
  });
  volume.priceScale().applyOptions({ scaleMargins: { top: 0.81, bottom: 0 } });

  function priceBar({ time, open, close, high, low }: Candle) {
    return { time: time as UTCTimestamp, open, close, high, low };
  }

  function volumeBar(candle: Candle) {
    return {
      time: candle.time as UTCTimestamp,
      value: candle.volume,
      color: candle.close >= candle.open ? 'rgba(34, 211, 154, 0.28)' : 'rgba(251, 90, 115, 0.28)',
    };
  }

  return {
    apply(change: ChartChange) {
      if (change.type === 'replace') {
        price.setData(change.candles.map(priceBar));
        volume.setData(change.candles.map(volumeBar));
        if (change.candles.length) {
          chart.timeScale().setVisibleLogicalRange({
            from: Math.max(0, change.candles.length - (container.clientWidth > 550 ? 74 : 44)),
            to: change.candles.length + 3,
          });
        }
      } else {
        for (const candle of change.candles) {
          price.update(priceBar(candle));
          volume.update(volumeBar(candle));
        }
      }
    },
    remove: () => chart.remove(),
  };
}
