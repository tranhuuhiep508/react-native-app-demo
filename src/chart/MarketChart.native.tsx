import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';
import type { MarketFrame } from '../trading-client';
import { chartHtml } from './generated/chartHtml';
import type { MarketChartProps } from './types';
import { chartChange } from './updates';

const source = { html: chartHtml };
const chartStyle = { flex: 1, backgroundColor: '#ffffff' };
const navigation = (request: { url: string }) => request.url === 'about:blank';

export function MarketChart({ frame, onApplied }: MarketChartProps) {
  const webView = useRef<WebView<object>>(null);
  const ready = useRef(false);
  const latest = useRef<MarketFrame | undefined>(undefined);
  const applied = useRef<MarketFrame | undefined>(undefined);
  const inFlight = useRef<MarketFrame | undefined>(undefined);
  const [instance, setInstance] = useState(0);

  const flush = useCallback(() => {
    const next = latest.current;
    if (!ready.current || inFlight.current || !next || !webView.current) return;
    const change = chartChange(applied.current, next);
    if (!change) return;
    inFlight.current = next;
    webView.current.injectJavaScript(`window.marketChartApply(${JSON.stringify(change)}); true;`);
  }, []);

  useEffect(() => {
    latest.current = frame;
    flush();
  }, [frame, flush]);

  const restart = useCallback(() => {
    ready.current = false;
    applied.current = undefined;
    inFlight.current = undefined;
    setInstance(value => value + 1);
  }, []);

  const onMessage = useCallback((event: WebViewMessageEvent) => {
    let message: { type?: string; revision?: number };
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (message.type === 'ready') {
      ready.current = true;
    } else if (message.type === 'applied' && inFlight.current?.revision === message.revision && inFlight.current) {
      applied.current = inFlight.current;
      inFlight.current = undefined;
      onApplied(applied.current);
    }
    flush();
  }, [flush, onApplied]);

  return (
    <View style={chartStyle} accessibilityLabel="Candlestick and volume chart">
      <WebView<object>
        key={instance}
        ref={webView}
        source={source}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={navigation}
        onMessage={onMessage}
        onContentProcessDidTerminate={restart}
        onRenderProcessGone={restart}
        scrollEnabled={false}
        style={chartStyle}
      />
    </View>
  );
}
