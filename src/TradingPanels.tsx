import { useEffect, useId, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Level, Order, Side, SymbolCode, Trade } from '../shared/protocol';
import { base, colors, formatNumber, formatTime, instruments } from './theme';
import { OverlayButton, TradingOverlay } from './TradingOverlays';

export function InstrumentMark({ symbol, large = false }: { symbol: SymbolCode; large?: boolean }) {
  const item = instruments[symbol];
  return (
    <View style={[styles.mark, large && styles.largeMark, { backgroundColor: item.background }]}>
      <Text style={[styles.letter, large && styles.largeLetter, { color: item.foreground }]}>{symbol[0]}</Text>
    </View>
  );
}

function depth(levels: readonly Level[]) {
  let total = 0;
  return levels.map(level => {
    total += level.quantity;
    return { ...level, total };
  });
}

function BookRows({ levels, max, side }: { levels: ReturnType<typeof depth>; max: number; side: 'bid' | 'ask' }) {
  return levels.map((level, index) => (
    <View key={index} style={styles.bookRow}>
      <View style={[
        styles.depth, side === 'ask' ? styles.askDepth : styles.bidDepth,
        { width: `${level.total / max * 100}%` },
      ]} />
      <Text style={[styles.bookValue, base.numbers, side === 'ask' ? base.down : base.up]}>{formatNumber(level.price)}</Text>
      <Text style={[styles.bookValue, styles.bookSize, base.numbers]}>{formatNumber(level.quantity)}</Text>
      <Text style={[styles.bookValue, styles.bookTotal, base.numbers]}>{formatNumber(level.total)}</Text>
    </View>
  ));
}

export function OrderBook({ bids = [], asks = [], levels = 10 }: { bids?: Level[]; asks?: Level[]; levels?: number }) {
  const [showSpreadHelp, setShowSpreadHelp] = useState(false);
  const spreadHelpId = useId();
  const bidDepth = depth(bids.slice(0, levels));
  const askDepth = depth(asks.slice(0, levels));
  const max = Math.max(1, bidDepth.at(-1)?.total ?? 0, askDepth.at(-1)?.total ?? 0);
  const spread = bids[0] && asks[0] ? asks[0].price - bids[0].price : undefined;
  const bestMid = bids[0] && asks[0] ? (bids[0].price + asks[0].price) / 2 : undefined;
  return (
    <View style={base.card}>
      <View style={base.head}>
        <Text accessibilityRole="header" style={base.heading}>Order book</Text>
        <Text style={styles.tag}>{levels}×{levels}</Text>
      </View>
      <View style={styles.bookBody}>
        <View style={styles.bookLabels}>
          <Text style={[base.label, styles.bookLabel]}>Price (VND)</Text>
          <Text style={[base.label, styles.bookLabel, styles.right]}>Shares</Text>
          <Text style={[base.label, styles.bookLabel, styles.right]}>Total</Text>
        </View>
        <View style={{ minHeight: levels * 19 }}>
          {askDepth.length ? <BookRows side="ask" levels={askDepth.reverse()} max={max} /> : null}
        </View>
        <View style={styles.spread}>
          <Text style={styles.midLabel}>{bestMid === undefined ? 'Mid price' : formatNumber(bestMid)}</Text>
          <Pressable
            accessibilityRole="button"
            aria-describedby={showSpreadHelp ? spreadHelpId : undefined}
            accessibilityLabel={`About the spread. Current spread ${spread === undefined ? 'unavailable' : `${formatNumber(spread)} VND`}`}
            aria-expanded={showSpreadHelp}
            onPress={() => setShowSpreadHelp(value => !value)}
            style={styles.spreadTrigger}
          >
            <Text style={[base.label, base.numbers]}>Spread {formatNumber(spread)}</Text>
            <Text style={styles.helpIcon}>?</Text>
          </Pressable>
          {showSpreadHelp && (
            <View nativeID={spreadHelpId} role="tooltip" style={styles.tooltip} accessibilityLiveRegion="polite">
              <Text style={styles.tooltipTitle}>Bid–ask spread</Text>
              <Text style={styles.tooltipText}>The difference between the lowest ask and the highest bid.</Text>
            </View>
          )}
        </View>
        <View style={{ minHeight: levels * 19 }}>
          {bidDepth.length ? <BookRows side="bid" levels={bidDepth} max={max} /> : null}
        </View>
      </View>
    </View>
  );
}

export function TradeTape({ trades = [], side = 'all' }: { trades?: Trade[]; side?: Side | 'all' }) {
  const visibleTrades = side === 'all' ? trades : trades.filter(trade => trade.side === side);
  return (
    <View style={base.card}>
      <View style={base.head}>
        <Text accessibilityRole="header" style={base.heading}>Recent trades</Text>
        <Text style={base.label}>Vietnam time · UTC+7</Text>
      </View>
      <View style={styles.tradeBody}>
        <View style={styles.tradeHeader}>
          <Text style={[base.label, styles.tradeCell]}>Time</Text>
          <Text style={[base.label, styles.tradeCell]}>Side</Text>
          <Text style={[base.label, styles.tradeCell, styles.right]}>Price (VND)</Text>
          <Text style={[base.label, styles.tradeCell, styles.right]}>Shares</Text>
        </View>
        {!visibleTrades.length && (
          <Text style={styles.empty}>{trades.length ? `No recent ${side} trades` : 'Waiting for trades'}</Text>
        )}
        <ScrollView style={styles.tradeScroll} nestedScrollEnabled>
          {visibleTrades.map(trade => (
            <View key={trade.id} style={styles.tradeRow}>
              <Text style={[styles.tradeCell, styles.tradeTime, base.numbers]}>{formatTime(trade.time)}</Text>
              <Text style={[styles.tradeCell, styles.tradeData, trade.side === 'buy' ? base.up : base.down]}>
                {trade.side === 'buy' ? 'Buy' : 'Sell'}
              </Text>
              <Text style={[styles.tradeCell, styles.tradeData, styles.right, base.numbers]}>{formatNumber(trade.price)}</Text>
              <Text style={[styles.tradeCell, styles.tradeData, styles.right, base.numbers]}>{formatNumber(trade.quantity)}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

function parseWhole(value: string) {
  const trimmed = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(trimmed)) return NaN;
  const number = Number(trimmed.replace(/,/g, ''));
  return Number.isSafeInteger(number) && number > 0 ? number : NaN;
}

export function OrderTicket({ symbol, last, live, pending, error, onPlace, visible = true }: {
  symbol: SymbolCode;
  last?: number;
  live: boolean;
  pending: number;
  error?: string;
  onPlace: (side: Side, price: number, quantity: number) => void;
  visible?: boolean;
}) {
  const [side, setSide] = useState<Side>('buy');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [review, setReview] = useState<{ side: Side; price: number; shares: number; value: number }>();
  const chosenPrice = parseWhole(price || (last?.toString() ?? ''));
  const shares = parseWhole(quantity);
  const value = chosenPrice * shares;
  const valid = Number.isSafeInteger(chosenPrice) && Number.isSafeInteger(shares) && Number.isSafeInteger(value);
  const canSubmit = live && pending === 0;

  useEffect(() => {
    if (!visible) setReview(undefined);
  }, [visible]);

  function reviewOrder() {
    setInvalid(!valid);
    if (valid && canSubmit) {
      Keyboard.dismiss();
      setReview({ side, price: chosenPrice, shares, value });
    }
  }

  function closeReview() {
    setReview(undefined);
  }

  function confirmOrder() {
    if (!review || !canSubmit || !visible) return;
    closeReview();
    onPlace(review.side, review.price, review.shares);
  }

  return (
    <View style={base.card}>
      <View style={base.head}>
        <Text accessibilityRole="header" style={base.heading}>Paper order</Text>
        <Text style={styles.tag}>LIMIT</Text>
      </View>
      <View style={styles.ticketBody}>
        <View style={styles.sides}>
          {(['buy', 'sell'] as const).map(option => (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: side === option }}
              onPress={() => setSide(option)}
              style={[styles.sideButton, side === option && (option === 'buy' ? styles.buySelected : styles.sellSelected)]}
            >
              <Text style={[styles.sideText, side === option && (option === 'buy' ? base.up : base.down)]}>
                {option === 'buy' ? 'Buy' : 'Sell'}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.fields}>
          <View style={styles.field}>
            <Text style={base.label}>Limit price</Text>
            <TextInput
              accessibilityLabel="Limit price"
              style={[styles.input, base.numbers]}
              value={price}
              onChangeText={text => { setPrice(text); setInvalid(false); }}
              placeholder={last === undefined ? 'VND' : formatNumber(last)}
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              inputMode="numeric"
            />
          </View>
          <View style={styles.field}>
            <Text style={base.label}>Quantity</Text>
            <TextInput
              accessibilityLabel="Quantity"
              style={[styles.input, base.numbers]}
              value={quantity}
              onChangeText={text => { setQuantity(text); setInvalid(false); }}
              placeholder="Shares"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              inputMode="numeric"
            />
          </View>
        </View>
        <View style={styles.estimate}>
          <Text style={base.detail}>Order value</Text>
          <Text style={[base.detail, base.numbers, base.bold]}>{valid ? `${formatNumber(value)} VND` : '—'}</Text>
        </View>
        {(invalid || error) && (
          <Text accessibilityRole="alert" style={styles.error}>
            {invalid ? 'Enter a positive whole price and share quantity within the supported range.' : error}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSubmit }}
          disabled={!canSubmit}
          onPress={reviewOrder}
          style={({ pressed }) => [
            styles.submit, side === 'sell' && styles.submitSell, !canSubmit && styles.disabled, pressed && styles.pressed,
          ]}
        >
          <Text style={styles.submitText}>
            {pending > 0 ? 'Sending…' : `Review ${side} order · ${symbol}`}
          </Text>
        </Pressable>
      </View>
      <TradingOverlay
        title="Review paper order"
        visible={visible && review !== undefined}
        onClose={closeReview}
        actions={
          <>
            <OverlayButton label="Back to ticket" onPress={closeReview} />
            <OverlayButton
              label="Place paper order"
              tone={review?.side === 'sell' ? 'sell' : 'primary'}
              disabled={!canSubmit || !review}
              onPress={confirmOrder}
            />
          </>
        }
      >
        {review && (
          <>
            <View style={styles.reviewDetails}>
              <Text style={base.heading}>
                <Text style={review.side === 'buy' ? base.up : base.down}>{review.side === 'buy' ? 'Buy' : 'Sell'}</Text>
                {' '}{symbol} · Limit order
              </Text>
              <View style={styles.estimate}>
                <Text style={base.detail}>Limit price</Text>
                <Text style={[base.detail, base.numbers, base.bold]}>{formatNumber(review.price)} VND</Text>
              </View>
              <View style={styles.estimate}>
                <Text style={base.detail}>Quantity</Text>
                <Text style={[base.detail, base.numbers, base.bold]}>{formatNumber(review.shares)} shares</Text>
              </View>
              <View style={[styles.estimate, styles.reviewTotal]}>
                <Text style={base.detail}>Order value</Text>
                <Text style={[base.detail, base.numbers, base.bold]}>{formatNumber(review.value)} VND</Text>
              </View>
            </View>
            {!canSubmit && (
              <Text accessibilityLiveRegion="polite" style={base.detail}>
                {live ? 'Waiting for the previous order request.' : 'Order submission will resume when the feed reconnects.'}
              </Text>
            )}
          </>
        )}
      </TradingOverlay>
    </View>
  );
}

export function PaperOrders({ orders, live, onCancel, emptyMessage = 'No paper orders yet' }: {
  orders: Order[];
  emptyMessage?: string;
  live: boolean;
  onCancel: (id: string) => void;
}) {
  return (
    <View style={base.card}>
      <View style={base.head}>
        <Text accessibilityRole="header" style={base.heading}>Paper orders</Text>
        <Text style={styles.tag}>{orders.length} {orders.length === 1 ? 'ORDER' : 'ORDERS'}</Text>
      </View>
      {!orders.length && <Text style={styles.emptyOrders}>{emptyMessage}</Text>}
      {orders.map(order => (
        <View key={order.id} style={styles.orderRow}>
          <View style={styles.orderText}>
            <Text style={styles.orderSymbol}>{order.symbol} <Text style={order.side === 'buy' ? base.up : base.down}>{order.side}</Text></Text>
            <Text style={[base.detail, base.numbers]}>
              {formatNumber(order.quantity)} shares at {formatNumber(order.fillPrice ?? order.price)} VND
            </Text>
          </View>
          <Text style={[styles.orderStatus, order.status === 'filled' && styles.filled, order.status === 'open' && styles.open]}>
            {order.status}
          </Text>
          {order.status === 'open' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Cancel ${order.symbol} order`}
              disabled={!live}
              onPress={() => onCancel(order.id)}
              style={[styles.cancel, !live && styles.disabled]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    color: colors.secondary, backgroundColor: colors.canvas, paddingHorizontal: 8, paddingVertical: 4,
    lineHeight: 13, fontSize: 10, fontWeight: '700', letterSpacing: 0.65, borderRadius: 5,
  },
  mark: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  largeMark: { width: 42, height: 42, borderRadius: 11 },
  letter: { fontSize: 15, fontWeight: '800' },
  largeLetter: { fontSize: 20 },
  pressed: { opacity: 0.72 },
  bookBody: { paddingHorizontal: 13, paddingBottom: 10 },
  bookLabels: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, paddingBottom: 9 },
  bookLabel: { flex: 1, fontSize: 10 },
  right: { textAlign: 'right' },
  bookRow: {
    minHeight: 19, paddingHorizontal: 5, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', overflow: 'hidden',
  },
  depth: { position: 'absolute', right: 0, top: 1, bottom: 1, borderRadius: 2 },
  askDepth: { backgroundColor: colors.redTint },
  bidDepth: { backgroundColor: colors.greenTint },
  bookValue: { flex: 1, lineHeight: 17, fontSize: 11, fontWeight: '700', color: colors.ink },
  bookSize: { textAlign: 'right', fontWeight: '500' },
  bookTotal: { textAlign: 'right', fontWeight: '500', color: colors.secondary },
  spread: {
    paddingVertical: 7, paddingHorizontal: 5, marginVertical: 5, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.rule,
    zIndex: 1,
  },
  midLabel: { color: colors.ink, fontVariant: ['tabular-nums'], fontWeight: '800', fontSize: 15 },
  spreadTrigger: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 6 },
  helpIcon: {
    width: 18, height: 18, lineHeight: 18, textAlign: 'center', borderRadius: 9,
    backgroundColor: colors.blueTint, color: colors.blueDark, fontSize: 11, fontWeight: '800',
  },
  tooltip: {
    position: 'absolute', top: '100%', right: 0, width: 216, maxWidth: '100%',
    padding: 9, gap: 3, borderRadius: 8, backgroundColor: colors.ink,
  },
  tooltipTitle: { color: colors.paper, fontSize: 12, fontWeight: '700' },
  tooltipText: { color: '#e7edf8', fontSize: 12, lineHeight: 17 },
  tradeBody: { paddingHorizontal: 15, paddingBottom: 8 },
  tradeHeader: { flexDirection: 'row', minHeight: 28, paddingHorizontal: 4, borderBottomWidth: 1, borderColor: colors.rule },
  tradeScroll: { maxHeight: 186 },
  tradeRow: {
    flexDirection: 'row', paddingHorizontal: 4, height: 31, alignItems: 'center',
    borderBottomWidth: 1, borderColor: colors.rule,
  },
  tradeCell: { flex: 1 },
  tradeTime: { color: colors.secondary, fontSize: 11 },
  tradeData: { color: colors.ink, fontSize: 11, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 13, paddingVertical: 15 },
  ticketBody: { paddingHorizontal: 15, paddingBottom: 15, gap: 12 },
  sides: { backgroundColor: colors.canvas, padding: 3, borderRadius: 9, flexDirection: 'row', gap: 3 },
  sideButton: { flex: 1, minHeight: 34, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  sideText: { color: colors.secondary, fontWeight: '700', fontSize: 13 },
  buySelected: { backgroundColor: colors.greenTint },
  sellSelected: { backgroundColor: colors.redTint },
  fields: { flexDirection: 'row', gap: 9 },
  field: { flex: 1, minWidth: 0, gap: 4 },
  input: {
    minHeight: 41, paddingHorizontal: 9, borderWidth: 1, borderColor: colors.border,
    borderRadius: 8, backgroundColor: colors.paper, color: colors.ink, fontSize: 14,
  },
  estimate: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 7 },
  reviewDetails: { padding: 12, borderRadius: 10, gap: 9, backgroundColor: colors.canvas },
  reviewTotal: { paddingTop: 8, borderTopWidth: 1, borderColor: colors.border },
  error: { fontSize: 12, color: colors.red },
  submit: { backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center', minHeight: 42, borderRadius: 8 },
  submitSell: { backgroundColor: colors.red },
  disabled: { opacity: 0.5 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  emptyOrders: { color: colors.muted, fontSize: 13, paddingHorizontal: 17, paddingBottom: 16 },
  orderRow: {
    paddingHorizontal: 15, paddingVertical: 9, gap: 8, minHeight: 55, borderTopWidth: 1,
    borderColor: colors.rule, flexDirection: 'row', alignItems: 'center',
  },
  orderText: { flex: 1, minWidth: 0 },
  orderSymbol: { color: colors.ink, fontWeight: '800', fontSize: 13, textTransform: 'uppercase' },
  orderStatus: {
    color: colors.secondary, backgroundColor: colors.canvas, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 5,
    textTransform: 'capitalize', fontSize: 10, fontWeight: '700',
  },
  filled: { color: colors.green, backgroundColor: colors.greenTint },
  open: { color: colors.blueDark, backgroundColor: colors.blueTint },
  cancel: { paddingVertical: 5, paddingHorizontal: 6 },
  cancelText: { color: colors.blueDark, fontWeight: '700', fontSize: 11 },
});
