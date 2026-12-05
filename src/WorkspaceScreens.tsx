import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Order, SymbolCode } from '../shared/protocol';
import { InstrumentDirectory } from './InstrumentDirectory';
import { InstrumentMark, PaperOrders } from './TradingPanels';
import type { MarketFrame } from './trading-client';
import { base, colors, formatNumber, instruments } from './theme';

const ink = '#132740';
const mint = '#b2f0d1';
const orderFilters = [
  { label: 'All orders', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'Filled', value: 'filled' },
  { label: 'Cancelled', value: 'cancelled' },
] as const;

function PageHeading({ title, detail }: { title: string; detail: string }) {
  return (
    <View style={styles.pageHead}>
      <Text accessibilityRole="header" style={styles.pageTitle}>{title}</Text>
      <Text style={base.detail}>{detail}</Text>
    </View>
  );
}

export function MarketsScreen({ symbol, market, locked, openOrders, onSelect, onOrders }: {
  symbol: SymbolCode;
  market?: MarketFrame;
  locked: boolean;
  openOrders: number;
  onSelect: (symbol: SymbolCode) => void;
  onOrders: () => void;
}) {
  const candles = market?.candles.slice(-22) ?? [];
  const last = candles.at(-1);
  const previous = candles.at(-2);
  const change = last && previous ? ((last.close - previous.close) / previous.close) * 100 : undefined;
  const maxVolume = Math.max(1, ...candles.map(bar => bar.volume));

  return (
    <>
      <PageHeading title="Markets" detail="Explore HOSE listings and open a ticker to trade in your paper session." />
      <View style={styles.overview}>
        <View style={styles.featured}>
          <View style={styles.featuredTop}>
            <InstrumentMark symbol={symbol} large />
            <View style={styles.featuredName}>
              <Text style={styles.featuredSymbol}>{symbol}</Text>
              <Text style={styles.featuredCompany} numberOfLines={1}>{instruments[symbol].name} · HOSE</Text>
            </View>
          </View>
          <View style={styles.quoteGrid}>
            <View style={styles.featuredName}>
              <Text style={styles.featuredPrice}>{formatNumber(last?.close)} <Text style={styles.unit}>VND</Text></Text>
              {change !== undefined && (
                <Text style={[styles.quoteChange, change < 0 && styles.quoteDown]}>
                  {change >= 0 ? '+' : '−'}{Math.abs(change).toFixed(2)}% last minute
                </Text>
              )}
            </View>
            {candles.length > 0 && (
              <View style={styles.volume}>
                <View style={styles.bars} accessible={false}>
                  {candles.map(candle => (
                    <View
                      key={candle.time}
                      style={[styles.bar, { height: Math.max(2, candle.volume / maxVolume * 37) }, candle.close < candle.open && styles.barDown]}
                    />
                  ))}
                </View>
                <Text style={styles.volumeLabel}>Recent volume · 1m</Text>
              </View>
            )}
          </View>
          <Pressable accessibilityRole="button" onPress={() => onSelect(symbol)} style={styles.chartButton}>
            <Text style={styles.chartButtonText}>Open chart</Text>
            <Text style={styles.chartButtonText}>↗</Text>
          </Pressable>
        </View>
        <View style={[base.card, styles.session]}>
          <Text style={styles.sessionTitle}>Paper session</Text>
          <View style={styles.sessionCount}>
            <Text style={styles.metricValue}>{openOrders}</Text>
            <Text style={base.detail}>{openOrders === 1 ? 'open order' : 'open orders'}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={onOrders} style={styles.sessionLink}>
            <Text style={styles.sessionLinkText}>View orders →</Text>
          </Pressable>
        </View>
      </View>
      <InstrumentDirectory selected={symbol} locked={locked} onSelect={onSelect} />
    </>
  );
}

export const OrdersScreen = memo(function OrdersScreen({ orders, live, pending, error, onCancel, onTrade }: {
  orders: Order[];
  live: boolean;
  pending: number;
  error?: string;
  onCancel: (id: string) => void;
  onTrade: () => void;
}) {
  const [filter, setFilter] = useState<(typeof orderFilters)[number]['value']>('all');
  const visibleOrders = filter === 'all' ? orders : orders.filter(order => order.status === filter);
  const counts = {
    all: orders.length,
    open: orders.filter(order => order.status === 'open').length,
    filled: orders.filter(order => order.status === 'filled').length,
    cancelled: orders.filter(order => order.status === 'cancelled').length,
  };

  return (
    <>
      <View style={styles.orderHead}>
        <PageHeading title="Orders" detail="Review and manage orders from this paper trading session." />
        <Pressable accessibilityRole="button" onPress={onTrade} style={styles.tradeButton}>
          <Text style={styles.tradeButtonText}>Go to Trade</Text>
        </Pressable>
      </View>
      <View style={styles.orderFilters} accessibilityLabel="Order status">
        {orderFilters.map(option => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            aria-checked={filter === option.value}
            onPress={() => setFilter(option.value)}
            style={[styles.orderFilter, filter === option.value && styles.orderFilterActive]}
          >
            <Text style={[styles.filterLabel, filter === option.value && styles.filterLabelActive]}>
              {option.label} {counts[option.value]}
            </Text>
          </Pressable>
        ))}
      </View>
      {error && <Text accessibilityRole="alert" style={styles.orderError}>{error}</Text>}
      <PaperOrders
        orders={visibleOrders}
        emptyMessage={filter === 'all' ? 'No paper orders yet' : `No ${filter} orders`}
        live={live && pending === 0}
        onCancel={onCancel}
      />
    </>
  );
});

const styles = StyleSheet.create({
  pageHead: { gap: 4, flexShrink: 1 },
  pageTitle: { color: colors.ink, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  overview: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  featured: { flexGrow: 3, flexShrink: 1, flexBasis: 350, minWidth: 0, padding: 18, gap: 15, borderRadius: 15, backgroundColor: ink },
  featuredTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featuredName: { flex: 1, minWidth: 0 },
  featuredSymbol: { color: colors.paper, fontSize: 18, fontWeight: '800' },
  featuredCompany: { color: '#b5c7da', fontSize: 12, lineHeight: 18 },
  quoteGrid: { flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10 },
  featuredPrice: { color: colors.paper, fontSize: 27, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unit: { color: '#b5c7da', fontSize: 11, fontWeight: '700' },
  quoteChange: { color: mint, fontSize: 11, marginTop: 2, fontWeight: '700' },
  quoteDown: { color: '#ffacb7' },
  volume: { flexShrink: 1, flexBasis: 126, gap: 5 },
  bars: { height: 37, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { flex: 1, backgroundColor: '#73cfad', borderRadius: 2 },
  barDown: { backgroundColor: '#bd889a' },
  volumeLabel: { textAlign: 'right', color: '#b5c7da', fontSize: 10 },
  chartButton: {
    alignSelf: 'flex-start', minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 12, borderRadius: 8, backgroundColor: mint,
  },
  chartButtonText: { color: '#124236', fontSize: 13, fontWeight: '800' },
  session: { flexGrow: 1, flexBasis: 175, justifyContent: 'space-between', minHeight: 112, padding: 17, gap: 8 },
  sessionTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  sessionCount: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  metricValue: { color: colors.ink, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sessionLink: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  sessionLinkText: { color: colors.blueDark, fontSize: 13, fontWeight: '800' },
  orderHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'flex-end' },
  tradeButton: { minHeight: 42, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 8, backgroundColor: colors.blue },
  tradeButtonText: { color: colors.paper, fontSize: 13, fontWeight: '800' },
  orderFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  orderFilter: {
    paddingHorizontal: 12, paddingVertical: 10, minHeight: 42, justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, borderRadius: 9, backgroundColor: colors.paper,
  },
  orderFilterActive: { borderColor: '#b7cdfa', backgroundColor: colors.blueTint },
  filterLabel: { color: colors.secondary, fontWeight: '700', fontSize: 12 },
  filterLabelActive: { color: colors.blueDark },
  orderError: { color: colors.red, fontSize: 13 },
});
