import { CandlestickSeries, ColorType, CrosshairMode, HistogramSeries, createChart } from 'lightweight-charts';
import type { Time, UTCTimestamp } from 'lightweight-charts';
import type { Candle } from '../../shared/protocol';
import type { ChartChange } from './updates';

const UP = '#078563';
const DOWN = '#d64458';
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
const priceFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function mountChart(container: HTMLDivElement) {
  const chart = createChart(container, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: '#ffffff' },
      textColor: '#637186',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      fontSize: 11,
      attributionLogo: true,
    },
    grid: { vertLines: { color: '#f0f3f7' }, horzLines: { color: '#edf1f6' } },
    rightPriceScale: { borderColor: '#e7edf4', scaleMargins: { top: 0.09, bottom: 0.22 }, minimumWidth: 66 },
    timeScale: {
      borderColor: '#e7edf4',
      timeVisible: true,
      secondsVisible: false,
      rightOffset: 4,
      tickMarkFormatter: (time: Time) => typeof time === 'number' ? timeFormat.format(time * 1000) : null,
    },
    localization: {
      priceFormatter: (price: number) => priceFormat.format(price),
      timeFormatter: (time: UTCTimestamp) => timeFormat.format(time * 1000),
    },
    crosshair: { mode: CrosshairMode.Normal },
    handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
  });
  const price = chart.addSeries(CandlestickSeries, {
    upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false,
    priceFormat: { type: 'price', precision: 0, minMove: 1 }, priceLineColor: '#2868e8',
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
      color: candle.close >= candle.open ? '#9bd8c9' : '#f1aeb9',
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
