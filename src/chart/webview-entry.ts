import { mountChart } from './runtime';
import type { ChartChange } from './updates';

declare global {
  interface Window {
    ReactNativeWebView: { postMessage: (message: string) => void };
    marketChartApply: (change: ChartChange) => void;
  }
}

const container = document.getElementById('chart');
if (container instanceof HTMLDivElement) {
  const chart = mountChart(container);
  window.marketChartApply = change => {
    chart.apply(change);
    requestAnimationFrame(() => window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'applied', revision: change.revision })));
  };
  window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
}
