import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Order, SymbolCode } from '../shared/protocol';
import { ArrowUpRightIcon } from './Icons';
import { InstrumentDirectory } from './InstrumentDirectory';
import { InstrumentMark, PaperOrders } from './TradingPanels';
import type { MarketFrame } from './trading-client';
import { base, colors, formatCompact, formatNumber, instruments } from './theme';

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

export function MarketsScreen({
  symbol,
  market,
  locked,
  live,
  feedRate,
  orderSummary,
  onSelect,
  onOrders,
}: {
  symbol: SymbolCode;
  market?: MarketFrame;
  locked: boolean;
  live: boolean;
  feedRate: number;
  orderSummary: { open: number; filled: number; total: number };
  onSelect: (symbol: SymbolCode) => void;
  onOrders: () => void;
}) {
  const candles = market?.candles.slice(-24) ?? [];
  const last = candles.at(-1);
  const previous = candles.at(-2);
  const change = last && previous ? ((last.close - previous.close) / previous.close) * 100 : undefined;
  const maxVolume = Math.max(1, ...candles.map(bar => bar.volume));
  const activeInstrument = instruments[symbol];

  return (
    <>
      <View style={styles.marketsHeader}>
        <PageHeading title="Markets" detail="Explore HOSE listings and jump into live paper execution." />
        <View style={styles.listingsBadge}>
          <Text style={styles.listingsBadgeText}>12 HOSE LISTINGS</Text>
        </View>
      </View>

      <View style={styles.overview}>
        <View style={[base.card, styles.featured]}>
          <View style={[styles.accentStripe, { backgroundColor: activeInstrument.foreground }]} />
          <View style={styles.featuredTop}>
            <InstrumentMark symbol={symbol} large />
            <View style={styles.featuredName}>
              <View style={styles.featuredTitleRow}>
                <Text style={styles.featuredSymbol}>{symbol}</Text>
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillText}>HOSE</Text>
                </View>
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillText}>{activeInstrument.sector}</Text>
                </View>
              </View>
              <Text style={base.detail} numberOfLines={1}>{activeInstrument.name}</Text>
            </View>
            <View style={[styles.livePill, !live && styles.livePillMuted]}>
              <View style={[styles.liveDot, !live && styles.liveDotMuted]} />
              <Text style={[styles.liveText, !live && styles.liveTextMuted]}>{live ? 'Live' : 'Sync'}</Text>
            </View>
          </View>

          <View style={styles.quoteGrid}>
            <View style={styles.quoteBlock}>
              <View style={styles.priceRow}>
                <Text style={[styles.featuredPrice, base.numbers]}>{formatNumber(last?.close)}</Text>
                <Text style={styles.unit}>VND</Text>
              </View>
              {change !== undefined && (
                <View style={[styles.deltaPill, change < 0 ? styles.deltaDown : styles.deltaUp]}>
                  <Text style={[styles.quoteChange, base.numbers, change < 0 ? base.down : base.up]}>
                    {change >= 0 ? '+' : '−'}{Math.abs(change).toFixed(2)}% · 1m
                  </Text>
                </View>
              )}
            </View>
            {candles.length > 0 && (
              <View style={styles.volume}>
                <View style={styles.bars} accessible={false}>
                  {candles.map(candle => (
                    <View
                      key={candle.time}
                      style={[
                        styles.bar,
                        { height: Math.max(3, (candle.volume / maxVolume) * 40) },
                        candle.close < candle.open && styles.barDown,
                      ]}
                    />
                  ))}
                </View>
                <Text style={styles.volumeLabel}>Recent 1m volume</Text>
              </View>
            )}
          </View>

          <View style={styles.ohlcRow}>
            {[
              ['Open', formatNumber(last?.open)],
              ['High', formatNumber(last?.high)],
              ['Low', formatNumber(last?.low)],
              ['Vol', formatCompact(last?.volume)],
            ].map(([label, val]) => (
              <View key={label} style={styles.ohlcCell}>
                <Text style={base.eyebrow}>{label}</Text>
                <Text style={[styles.ohlcValue, base.numbers]}>{val}</Text>
              </View>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => onSelect(symbol)}
            style={({ pressed }) => [styles.chartButton, pressed && styles.pressed]}
          >
            <Text style={styles.chartButtonText}>Trade {symbol}</Text>
            <ArrowUpRightIcon size={14} color={colors.greenInk} />
          </Pressable>
        </View>

        <View style={[base.card, styles.session]}>
          <View style={styles.sessionHead}>
            <Text style={styles.sessionTitle}>Paper session</Text>
            <View style={[styles.feedBadge, !live && styles.feedBadgeWarn]}>
              <Text style={[styles.feedBadgeText, base.numbers, !live && styles.feedBadgeWarnText]}>
                {feedRate > 0 ? `${formatNumber(feedRate)} ev/s` : live ? 'Active' : 'Offline'}
              </Text>
            </View>
          </View>
          <View style={styles.sessionCount}>
            <Text style={[styles.metricValue, base.numbers]}>{orderSummary.open}</Text>
            <Text style={base.detail}>{orderSummary.open === 1 ? 'open order' : 'open orders'}</Text>
          </View>
          <View style={styles.sessionStats}>
            <View style={styles.sessionStat}>
              <Text style={base.eyebrow}>Filled</Text>
              <Text style={[styles.sessionStatVal, base.numbers]}>{orderSummary.filled}</Text>
            </View>
            <View style={styles.sessionStat}>
              <Text style={base.eyebrow}>Total</Text>
              <Text style={[styles.sessionStatVal, base.numbers]}>{orderSummary.total}</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onOrders}
            style={({ pressed }) => [styles.sessionLink, pressed && styles.pressed]}
          >
            <Text style={styles.sessionLinkText}>View orders →</Text>
          </Pressable>
        </View>
      </View>

      <InstrumentDirectory
        selected={symbol}
        locked={locked}
        onSelect={onSelect}
        activePrice={last?.close}
        activeChangePercent={change}
      />
    </>
  );
}

export const OrdersScreen = memo(function OrdersScreen({
  orders,
  live,
  pending,
  error,
  onCancel,
  onTrade,
}: {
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
        <PageHeading title="Orders" detail="Review and manage limit orders from this paper trading session." />
        <Pressable
          accessibilityRole="button"
          onPress={onTrade}
          style={({ pressed }) => [styles.tradeButton, pressed && styles.pressed]}
        >
          <Text style={styles.tradeButtonText}>Go to Trade</Text>
        </Pressable>
      </View>

      <View style={styles.summaryStrip}>
        <View style={styles.summaryTile}>
          <Text style={base.eyebrow}>Open</Text>
          <Text style={[styles.summaryVal, base.numbers, { color: colors.blueDark }]}>{counts.open}</Text>
        </View>
        <View style={styles.summaryTile}>
          <Text style={base.eyebrow}>Filled</Text>
          <Text style={[styles.summaryVal, base.numbers, { color: colors.green }]}>{counts.filled}</Text>
        </View>
        <View style={styles.summaryTile}>
          <Text style={base.eyebrow}>Cancelled</Text>
          <Text style={[styles.summaryVal, base.numbers, { color: colors.secondary }]}>{counts.cancelled}</Text>
        </View>
      </View>

      <View style={styles.orderFilters} accessibilityLabel="Order status">
        {orderFilters.map(option => {
          const active = filter === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              aria-checked={active}
              onPress={() => setFilter(option.value)}
              style={({ pressed }) => [styles.orderFilter, active && styles.orderFilterActive, pressed && styles.pressed]}
            >
              <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>
                {option.label}
              </Text>
              <View style={[styles.filterCount, active && styles.filterCountActive]}>
                <Text style={[styles.filterCountText, base.numbers, active && styles.filterCountTextActive]}>
                  {counts[option.value]}
                </Text>
              </View>
            </Pressable>
          );
        })}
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
  marketsHeader: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 },
  pageHead: { gap: 4, flexShrink: 1 },
  pageTitle: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  listingsBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  listingsBadgeText: { color: colors.secondary, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  overview: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  featured: {
    flexGrow: 3,
    flexShrink: 1,
    flexBasis: 360,
    minWidth: 0,
    padding: 18,
    gap: 16,
    overflow: 'hidden',
  },
  accentStripe: { position: 'absolute', top: 0, left: 0, right: 0, height: 2.5, opacity: 0.85 },
  featuredTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  featuredName: { flex: 1, minWidth: 0, gap: 3 },
  featuredTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  featuredSymbol: { color: colors.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  metaPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaPillText: { color: colors.secondary, fontSize: 10, fontWeight: '700' },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: colors.greenTint,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  livePillMuted: { backgroundColor: colors.amberTint, borderColor: colors.amberBorder },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green },
  liveDotMuted: { backgroundColor: colors.amber },
  liveText: { color: colors.green, fontSize: 10, fontWeight: '800' },
  liveTextMuted: { color: colors.amber },
  quoteGrid: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  quoteBlock: { gap: 6 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  featuredPrice: { color: colors.ink, fontSize: 31, lineHeight: 35, fontWeight: '800', letterSpacing: -0.6 },
  unit: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  deltaPill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  deltaUp: { backgroundColor: colors.greenTint, borderColor: colors.greenBorder },
  deltaDown: { backgroundColor: colors.redTint, borderColor: colors.redBorder },
  quoteChange: { fontSize: 11, fontWeight: '700' },
  volume: { flexShrink: 1, flexBasis: 148, gap: 5 },
  bars: { height: 40, flexDirection: 'row', alignItems: 'flex-end', gap: 2.5 },
  bar: { flex: 1, backgroundColor: 'rgba(34, 211, 154, 0.72)', borderRadius: 2 },
  barDown: { backgroundColor: 'rgba(251, 90, 115, 0.65)' },
  volumeLabel: { textAlign: 'right', color: colors.muted, fontSize: 10, fontWeight: '600' },
  ohlcRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ohlcCell: {
    flex: 1,
    minWidth: 70,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  ohlcValue: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  chartButton: {
    alignSelf: 'flex-start',
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 9,
    backgroundColor: colors.greenSolid,
  },
  chartButtonText: { color: colors.greenInk, fontSize: 13, fontWeight: '800' },
  session: { flexGrow: 1, flexBasis: 220, justifyContent: 'space-between', padding: 18, gap: 12 },
  sessionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sessionTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  feedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.greenTint,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  feedBadgeWarn: { backgroundColor: colors.amberTint, borderColor: colors.amberBorder },
  feedBadgeText: { color: colors.green, fontSize: 10, fontWeight: '800' },
  feedBadgeWarnText: { color: colors.amber },
  sessionCount: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  metricValue: { color: colors.ink, fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  sessionStats: { flexDirection: 'row', gap: 8 },
  sessionStat: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  sessionStatVal: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  sessionLink: {
    alignSelf: 'flex-start',
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
  },
  sessionLinkText: { color: colors.blueDark, fontSize: 12, fontWeight: '800' },
  orderHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'flex-end' },
  tradeButton: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 9, backgroundColor: colors.blue },
  tradeButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  summaryStrip: { flexDirection: 'row', gap: 10 },
  summaryTile: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 3,
  },
  summaryVal: { fontSize: 22, fontWeight: '800' },
  orderFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  orderFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    backgroundColor: colors.paper,
  },
  orderFilterActive: { borderColor: colors.blueBorder, backgroundColor: colors.blueTint },
  filterLabel: { color: colors.secondary, fontWeight: '700', fontSize: 12 },
  filterLabelActive: { color: colors.blueDark },
  filterCount: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    backgroundColor: colors.surface,
  },
  filterCountActive: { backgroundColor: 'rgba(59, 130, 246, 0.28)' },
  filterCountText: { color: colors.muted, fontSize: 11, fontWeight: '800' },
  filterCountTextActive: { color: colors.blueDark },
  orderError: { color: colors.red, fontSize: 13 },
  pressed: { opacity: 0.72 },
});
