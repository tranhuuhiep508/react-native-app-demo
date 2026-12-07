import { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { MarketChart } from './chart/MarketChart';
import { Diagnostics } from './Diagnostics';
import { ActivityIcon } from './Icons';
import { defaultMarketFilters, MarketFilterControl } from './TradingOverlays';
import { InstrumentMark, OrderBook, OrderTicket, TradeTape } from './TradingPanels';
import type { MarketFrame, TradingClient } from './trading-client';
import { base, colors, formatNumber, instruments } from './theme';

const tradingView = 'https://www.tradingview.com/';

export function TradeScreen({ client, state, width, visible, connectionLabel }: {
  client: TradingClient;
  state: ReturnType<TradingClient['getSnapshot']>;
  width: number;
  visible: boolean;
  connectionLabel: string;
}) {
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [filters, setFilters] = useState(defaultMarketFilters);
  const [renderedStream, setRenderedStream] = useState<number>();
  const [mobileDepthTab, setMobileDepthTab] = useState<'book' | 'tape'>('book');
  const [selectedPrice, setSelectedPrice] = useState<{ price: number; seq: number }>();

  const mobile = width < 800;
  const wide = width >= 1240;
  const active = state.connection === 'live';
  const benchmarkRunning = state.benchmarkStarting || (state.benchmark !== undefined && state.benchmark.phase !== 'complete');
  const market = state.market;
  const candle = market?.candles.at(-1);
  const previous = market?.candles.at(-2);
  const change = candle && previous ? candle.close - previous.close : undefined;
  const changePercent = change !== undefined && previous?.close ? (change / previous.close) * 100 : undefined;
  const chartReady = market !== undefined && renderedStream === market.streamId;
  const item = instruments[state.symbol];
  const tradeCount = market?.trades.length ?? 0;

  const onChartApplied = useCallback((frame: MarketFrame) => {
    setRenderedStream(frame.streamId);
    client.acknowledgeChart(frame);
  }, [client]);

  const onSelectPrice = useCallback((price: number) => {
    setSelectedPrice(prev => ({ price, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const chart = (
    <View style={[base.card, styles.chartCard]}>
      <View style={styles.chartToolbar}>
        <View style={styles.chartToolbarLeft}>
          <View style={styles.interval}>
            <Text style={styles.intervalText}>1m</Text>
          </View>
          <Text style={[base.label, styles.chartLabel]}>Candlesticks</Text>
        </View>
        {mobile ? (
          <Text style={[base.label, base.numbers]} numberOfLines={1}>
            H {formatNumber(candle?.high)}   L {formatNumber(candle?.low)}
          </Text>
        ) : (
          <View style={styles.ohlcStrip}>
            <Text style={[styles.ohlcItem, base.numbers]}>O <Text style={styles.ohlcVal}>{formatNumber(candle?.open)}</Text></Text>
            <Text style={[styles.ohlcItem, base.numbers]}>H <Text style={styles.ohlcVal}>{formatNumber(candle?.high)}</Text></Text>
            <Text style={[styles.ohlcItem, base.numbers]}>L <Text style={styles.ohlcVal}>{formatNumber(candle?.low)}</Text></Text>
            <Text style={[styles.ohlcItem, base.numbers]}>C <Text style={styles.ohlcVal}>{formatNumber(candle?.close)}</Text></Text>
          </View>
        )}
      </View>
      <View style={[styles.chart, mobile && styles.chartSmall, wide && styles.chartWide]}>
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
            <View style={styles.placeholderPill}>
              <Text style={styles.placeholderText}>{market ? 'Syncing chart…' : connectionLabel}</Text>
            </View>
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
      selectedPrice={selectedPrice}
    />
  );

  const orderBook = (
    <OrderBook
      key={`order-book-${state.symbol}`}
      bids={market?.bids}
      asks={market?.asks}
      levels={filters.depth}
      onSelectPrice={onSelectPrice}
      embedded={mobile}
    />
  );

  const tradeTape = (
    <TradeTape
      key={`trade-tape-${state.symbol}-${filters.side}`}
      trades={market?.trades}
      side={filters.side}
      embedded={mobile}
    />
  );

  return (
    <>
      <View style={[base.card, styles.terminalHeader, mobile && styles.terminalHeaderMobile]}>
        <View style={styles.instrumentRow}>
          <View style={styles.instrumentId}>
            <InstrumentMark large={!mobile} symbol={state.symbol} />
            <View style={styles.instrumentText}>
              <View style={styles.symbolMetaRow}>
                <Text accessibilityRole="header" style={styles.instrumentSymbol}>{state.symbol}</Text>
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillText}>HOSE</Text>
                </View>
                {!mobile && (
                  <View style={styles.metaPill}>
                    <Text style={styles.metaPillText}>{item.sector}</Text>
                  </View>
                )}
              </View>
              <Text style={base.detail} numberOfLines={1}>{item.name}</Text>
            </View>
          </View>

          <View style={styles.quoteBlock}>
            <View style={styles.quotePrice}>
              <Text style={[styles.lastPrice, mobile && styles.lastPriceSmall, base.numbers]}>{formatNumber(candle?.close)}</Text>
              <Text style={styles.currency}>VND</Text>
            </View>
            {change !== undefined && changePercent !== undefined && (
              <View style={[styles.changePill, change < 0 ? styles.changeDown : styles.changeUp]}>
                <Text style={[styles.changeText, base.numbers, change < 0 ? base.down : base.up]}>
                  {change >= 0 ? '+' : '−'}{formatNumber(Math.abs(change))} ({Math.abs(changePercent).toFixed(2)}%)
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.tools}>
          <Pressable
            accessibilityRole="button"
            aria-expanded={showDiagnostics}
            onPress={() => setShowDiagnostics(value => !value)}
            style={({ pressed }) => [styles.performance, showDiagnostics && styles.performanceActive, pressed && styles.pressed]}
          >
            <ActivityIcon size={14} color={showDiagnostics ? colors.blueDark : colors.secondary} />
            <Text style={[styles.performanceText, showDiagnostics && styles.performanceTextActive]}>Performance</Text>
            {benchmarkRunning && <View style={styles.runningDot} />}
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
          <View style={base.card}>
            <View style={styles.mobileTabs}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: mobileDepthTab === 'book' }}
                onPress={() => setMobileDepthTab('book')}
                style={[styles.mobileTab, mobileDepthTab === 'book' && styles.mobileTabActive]}
              >
                <Text style={[styles.mobileTabText, mobileDepthTab === 'book' && styles.mobileTabTextActive]}>
                  Order book ({filters.depth}×{filters.depth})
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: mobileDepthTab === 'tape' }}
                onPress={() => setMobileDepthTab('tape')}
                style={[styles.mobileTab, mobileDepthTab === 'tape' && styles.mobileTabActive]}
              >
                <Text style={[styles.mobileTabText, mobileDepthTab === 'tape' && styles.mobileTabTextActive]}>
                  Recent trades{tradeCount > 0 ? ` (${tradeCount})` : ''}
                </Text>
              </Pressable>
            </View>
            {mobileDepthTab === 'book' ? orderBook : tradeTape}
          </View>
        </View>
      ) : wide ? (
        <View style={styles.grid}>
          <View style={styles.chartColumn}>
            {chart}
            {tradeTape}
          </View>
          <View style={styles.wideBookColumn}>
            {orderBook}
          </View>
          <View style={styles.wideTicketColumn}>
            {ticket}
          </View>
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
  terminalHeader: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  terminalHeaderMobile: { paddingHorizontal: 13, paddingVertical: 11, gap: 10 },
  instrumentRow: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 340,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minWidth: 0,
  },
  instrumentId: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  instrumentText: { flexShrink: 1, minWidth: 0, gap: 2 },
  symbolMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  instrumentSymbol: { color: colors.ink, fontSize: 19, fontWeight: '800', lineHeight: 23, letterSpacing: -0.3 },
  metaPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaPillText: { color: colors.secondary, fontSize: 10, fontWeight: '700' },
  quoteBlock: { alignItems: 'flex-end', gap: 3 },
  quotePrice: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  lastPrice: { color: colors.ink, fontSize: 25, lineHeight: 29, fontWeight: '800', letterSpacing: -0.5 },
  lastPriceSmall: { fontSize: 21, lineHeight: 25 },
  currency: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  changePill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, borderWidth: 1 },
  changeUp: { backgroundColor: colors.greenTint, borderColor: colors.greenBorder },
  changeDown: { backgroundColor: colors.redTint, borderColor: colors.redBorder },
  changeText: { fontWeight: '700', fontSize: 11 },
  tools: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  performance: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.surface,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
  },
  performanceActive: { backgroundColor: colors.blueTint, borderColor: colors.blueBorder },
  performanceText: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  performanceTextActive: { color: colors.blueDark },
  runningDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green },
  pressed: { opacity: 0.72 },
  grid: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  column: { gap: 14, minWidth: 0 },
  chartColumn: { flex: 1, gap: 14, minWidth: 0 },
  bookColumn: { width: 326, gap: 14 },
  wideBookColumn: { width: 278, gap: 14 },
  wideTicketColumn: { width: 312, gap: 14 },
  chartCard: { overflow: 'hidden' },
  chartToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    minHeight: 42,
    borderBottomWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.paper,
  },
  chartToolbarLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chartLabel: { color: colors.secondary },
  interval: {
    backgroundColor: colors.blueTint,
    borderWidth: 1,
    borderColor: colors.blueBorder,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  intervalText: { color: colors.blueDark, fontSize: 11, fontWeight: '800' },
  ohlcStrip: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ohlcItem: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  ohlcVal: { color: colors.ink, fontWeight: '700' },
  chart: { height: 380, minWidth: 0 },
  chartSmall: { height: 280 },
  chartWide: { height: 430 },
  chartContent: { flex: 1 },
  chartPlaceholder: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.paper,
  },
  placeholderPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  placeholderText: { color: colors.secondary, fontSize: 12, fontWeight: '600' },
  mobileTabs: {
    flexDirection: 'row',
    gap: 4,
    margin: 12,
    padding: 3,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mobileTab: {
    flex: 1,
    minHeight: 34,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  mobileTabActive: { backgroundColor: colors.surfaceHover },
  mobileTabText: { color: colors.secondary, fontSize: 12, fontWeight: '700' },
  mobileTabTextActive: { color: colors.ink },
  attribution: { alignSelf: 'flex-start' },
  attributionText: { color: colors.muted, fontSize: 11, lineHeight: 16, textDecorationLine: 'underline' },
});
