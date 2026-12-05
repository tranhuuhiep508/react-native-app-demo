import { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { MarketChart } from './chart/MarketChart';
import { Diagnostics } from './Diagnostics';
import { defaultMarketFilters, MarketFilterControl } from './TradingOverlays';
import { InstrumentMark, OrderBook, OrderTicket, TradeTape } from './TradingPanels';
import type { MarketFrame, TradingClient } from './trading-client';
import { base, colors, formatNumber, instruments } from './theme';

const tradingView = 'https://www.tradingview.com/';

export function TradeScreen({ client, state, mobile, visible, connectionLabel }: {
  client: TradingClient;
  state: ReturnType<TradingClient['getSnapshot']>;
  mobile: boolean;
  visible: boolean;
  connectionLabel: string;
}) {
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [filters, setFilters] = useState(defaultMarketFilters);
  const [renderedStream, setRenderedStream] = useState<number>();
  const active = state.connection === 'live';
  const market = state.market;
  const candle = market?.candles.at(-1);
  const previous = market?.candles.at(-2);
  const change = candle && previous ? candle.close - previous.close : undefined;
  const changePercent = change !== undefined && previous?.close ? (change / previous.close) * 100 : undefined;
  const chartReady = market !== undefined && renderedStream === market.streamId;

  const onChartApplied = useCallback((frame: MarketFrame) => {
    setRenderedStream(frame.streamId);
    client.acknowledgeChart(frame);
  }, [client]);

  const chart = (
    <View style={[base.card, styles.chartCard]}>
      <View style={[styles.instrument, mobile && styles.instrumentSmall]}>
        <View style={styles.instrumentId}>
          <InstrumentMark large symbol={state.symbol} />
          <View style={styles.instrumentText}>
            <Text accessibilityRole="header" style={styles.instrumentSymbol}>{state.symbol}</Text>
            <Text style={base.detail} numberOfLines={1}>{instruments[state.symbol].name} · HOSE</Text>
          </View>
        </View>
        <View style={styles.quote}>
          <View style={styles.quotePrice}>
            <Text style={[styles.lastPrice, mobile && styles.lastPriceSmall, base.numbers]}>{formatNumber(candle?.close)}</Text>
            <Text style={[base.label, styles.currency]}>VND</Text>
          </View>
          {change !== undefined && changePercent !== undefined && (
            <Text style={[styles.change, base.numbers, change < 0 ? base.down : base.up]}>
              {change >= 0 ? '+' : '−'}{formatNumber(Math.abs(change))} ({Math.abs(changePercent).toFixed(2)}%)
            </Text>
          )}
        </View>
      </View>
      <View style={styles.chartToolbar}>
        <View style={styles.chartToolbarLeft}>
          <Text style={styles.interval}>1m</Text>
          <Text style={[base.label, styles.chartLabel]}>Candlesticks</Text>
        </View>
        <Text style={[base.label, base.numbers]} numberOfLines={1}>
          H {formatNumber(candle?.high)}   L {formatNumber(candle?.low)}
        </Text>
      </View>
      <View style={[styles.chart, mobile && styles.chartSmall]}>
        <View
          style={styles.chartContent}
          pointerEvents={chartReady ? 'auto' : 'none'}
          accessibilityElementsHidden={!chartReady}
          importantForAccessibility={chartReady ? 'auto' : 'no-hide-descendants'}
          aria-hidden={!chartReady}
        >
          <MarketChart frame={market} onApplied={onChartApplied} />
        </View>
        {!chartReady && (
          <View style={styles.chartPlaceholder}>
            <Text style={styles.placeholderText}>{market ? 'Syncing chart' : connectionLabel}</Text>
          </View>
        )}
      </View>
    </View>
  );
  const ticket = (
    <OrderTicket
      key={`order-ticket-${state.symbol}`}
      symbol={state.symbol}
      last={candle?.close}
      live={active}
      pending={state.pending}
      error={state.error}
      onPlace={client.placeOrder}
      visible={visible}
    />
  );
  const orderBook = (
    <OrderBook key={`order-book-${state.symbol}`} bids={market?.bids} asks={market?.asks} levels={filters.depth} />
  );
  const tradeTape = <TradeTape key={`trade-tape-${state.symbol}-${filters.side}`} trades={market?.trades} side={filters.side} />;

  return (
    <>
      <View style={styles.pageHead}>
        <View style={styles.titleBlock}>
          <Text accessibilityRole="header" style={styles.pageTitle}>Trade</Text>
          <Text style={base.detail}>Chart, market depth, and paper order entry</Text>
        </View>
        <View style={styles.tools}>
          <Pressable
            accessibilityRole="button"
            aria-expanded={showDiagnostics}
            onPress={() => setShowDiagnostics(value => !value)}
            style={[styles.performance, showDiagnostics && styles.performanceActive]}
          >
            <Text style={styles.performanceText}>Performance</Text>
          </Pressable>
          <MarketFilterControl filters={filters} onChange={setFilters} visible={visible} />
        </View>
      </View>
      {showDiagnostics && (
        <Diagnostics
          url={client.url}
          rate={state.rate}
          result={state.benchmark}
          starting={state.benchmarkStarting}
          live={active}
          onRate={client.selectRate}
          onStart={client.startBenchmark}
          onStop={client.stopBenchmark}
        />
      )}
      {mobile ? (
        <View style={styles.column}>
          {chart}
          {ticket}
          {orderBook}
          {tradeTape}
        </View>
      ) : (
        <View style={styles.grid}>
          <View style={styles.chartColumn}>
            {chart}
            {tradeTape}
          </View>
          <View style={styles.bookColumn}>
            {ticket}
            {orderBook}
          </View>
        </View>
      )}
      <Pressable
        accessibilityRole="link"
        onPress={Platform.OS === 'web' ? undefined : () => void Linking.openURL(tradingView)}
        {...(Platform.OS === 'web' ? { href: tradingView } : {})}
        style={styles.attribution}
      >
        <Text style={styles.attributionText}>TradingView Lightweight Charts™ · Copyright (с) 2025 TradingView, Inc.</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  pageHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  titleBlock: { gap: 4 },
  pageTitle: { color: colors.ink, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  tools: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  performance: {
    minHeight: 44, justifyContent: 'center', backgroundColor: colors.paper, paddingHorizontal: 11,
    borderWidth: 1, borderColor: colors.border, borderRadius: 8,
  },
  performanceActive: { backgroundColor: colors.blueTint, borderColor: '#c5d8ff' },
  performanceText: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  column: { gap: 16, minWidth: 0 },
  chartColumn: { flex: 1, gap: 16, minWidth: 0 },
  bookColumn: { width: 320, gap: 16 },
  chartCard: { overflow: 'hidden' },
  instrument: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 15,
    paddingHorizontal: 17, gap: 10,
  },
  instrumentSmall: { paddingHorizontal: 11 },
  instrumentId: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  instrumentText: { flexShrink: 1 },
  instrumentSymbol: { color: colors.ink, fontSize: 20, fontWeight: '800', lineHeight: 24 },
  quote: { alignItems: 'flex-end' },
  quotePrice: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  lastPrice: { color: colors.ink, fontSize: 28, lineHeight: 32, fontWeight: '800', letterSpacing: -0.45 },
  lastPriceSmall: { fontSize: 23, lineHeight: 27 },
  currency: { fontSize: 10 },
  change: { marginTop: 2, fontWeight: '700', fontSize: 11 },
  chartToolbar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 13,
    minHeight: 41, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.rule,
  },
  chartToolbarLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chartLabel: { color: colors.secondary },
  interval: {
    backgroundColor: colors.blueTint, color: colors.blueDark, fontSize: 11, fontWeight: '800',
    borderRadius: 5, paddingHorizontal: 7, paddingVertical: 4,
  },
  chart: { height: 381, minWidth: 0 },
  chartSmall: { height: 302 },
  chartContent: { flex: 1 },
  chartPlaceholder: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.paper },
  placeholderText: {
    color: colors.secondary, fontSize: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.canvas, borderRadius: 8,
  },
  attribution: { alignSelf: 'flex-start' },
  attributionText: { color: colors.secondary, fontSize: 11, lineHeight: 16, textDecorationLine: 'underline' },
});
