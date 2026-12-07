import { memo, useEffect, useId, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Level, Order, Side, SymbolCode, Trade } from '../shared/protocol';
import { base, colors, formatNumber, formatTime, instruments } from './theme';
import { OverlayButton, TradingOverlay } from './TradingOverlays';

const QUICK_QUANTITIES = [100, 500, 1000, 5000] as const;

export function InstrumentMark({ symbol, large = false }: { symbol: SymbolCode; large?: boolean }) {
  const item = instruments[symbol];
  return (
    <View style={[styles.mark, large && styles.largeMark, { backgroundColor: item.background, borderColor: item.border }]}>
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

function BookRows({
  levels,
  max,
  side,
  onSelectPrice,
}: {
  levels: ReturnType<typeof depth>;
  max: number;
  side: 'bid' | 'ask';
  onSelectPrice?: (price: number) => void;
}) {
  return levels.map((level, index) => (
    <Pressable
      key={index}
      disabled={!onSelectPrice}
      accessibilityRole={onSelectPrice ? 'button' : undefined}
      accessibilityLabel={onSelectPrice ? `Use ${side} price ${formatNumber(level.price)} VND` : undefined}
      onPress={onSelectPrice ? () => onSelectPrice(level.price) : undefined}
      style={styles.bookRow}
    >
      <View
        style={[
          styles.depth,
          side === 'ask' ? styles.askDepth : styles.bidDepth,
          { width: `${(level.total / max) * 100}%` },
        ]}
      />
      <Text style={[styles.bookValue, base.numbers, side === 'ask' ? base.down : base.up]}>{formatNumber(level.price)}</Text>
      <Text style={[styles.bookValue, styles.bookSize, base.numbers]}>{formatNumber(level.quantity)}</Text>
      <Text style={[styles.bookValue, styles.bookTotal, base.numbers]}>{formatNumber(level.total)}</Text>
    </Pressable>
  ));
}

export const OrderBook = memo(function OrderBook({
  bids = [],
  asks = [],
  levels = 10,
  onSelectPrice,
  embedded = false,
}: {
  bids?: Level[];
  asks?: Level[];
  levels?: number;
  onSelectPrice?: (price: number) => void;
  embedded?: boolean;
}) {
  const [showSpreadHelp, setShowSpreadHelp] = useState(false);
  const spreadHelpId = useId();
  const bidDepth = depth(bids.slice(0, levels));
  const askDepth = depth(asks.slice(0, levels));
  const bidTotal = bidDepth.at(-1)?.total ?? 0;
  const askTotal = askDepth.at(-1)?.total ?? 0;
  const max = Math.max(1, bidTotal, askTotal);
  const totalVolume = bidTotal + askTotal;
  const bidShare = totalVolume > 0 ? Math.round((bidTotal / totalVolume) * 100) : 50;
  const spread = bids[0] && asks[0] ? asks[0].price - bids[0].price : undefined;
  const bestMid = bids[0] && asks[0] ? (bids[0].price + asks[0].price) / 2 : undefined;

  return (
    <View style={!embedded && base.card}>
      {!embedded && (
        <View style={base.head}>
          <Text accessibilityRole="header" style={base.heading}>Order book</Text>
          <Text style={[styles.tag, base.numbers]}>{levels}×{levels}</Text>
        </View>
      )}
      <View style={styles.imbalanceWrap}>
        <View style={styles.imbalanceTrack}>
          <View style={[styles.imbalanceBid, { width: `${bidShare}%` }]} />
          <View style={[styles.imbalanceAsk, { width: `${100 - bidShare}%` }]} />
        </View>
        <View style={styles.imbalanceLabels}>
          <Text style={[styles.imbalanceText, base.up, base.numbers]}>Bid {bidShare}%</Text>
          <Text style={[styles.imbalanceText, base.down, base.numbers]}>Ask {100 - bidShare}%</Text>
        </View>
      </View>
      <View style={styles.bookBody}>
        <View style={styles.bookLabels}>
          <Text style={[base.eyebrow, styles.bookLabel]}>Price (VND)</Text>
          <Text style={[base.eyebrow, styles.bookLabel, styles.right]}>Shares</Text>
          <Text style={[base.eyebrow, styles.bookLabel, styles.right]}>Total</Text>
        </View>
        <View style={{ minHeight: levels * 21 }}>
          {askDepth.length ? <BookRows side="ask" levels={askDepth.reverse()} max={max} onSelectPrice={onSelectPrice} /> : null}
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
        <View style={{ minHeight: levels * 21 }}>
          {bidDepth.length ? <BookRows side="bid" levels={bidDepth} max={max} onSelectPrice={onSelectPrice} /> : null}
        </View>
      </View>
    </View>
  );
});

export const TradeTape = memo(function TradeTape({
  trades = [],
  side = 'all',
  embedded = false,
}: {
  trades?: Trade[];
  side?: Side | 'all';
  embedded?: boolean;
}) {
  const visibleTrades = side === 'all' ? trades : trades.filter(trade => trade.side === side);
  return (
    <View style={!embedded && base.card}>
      {!embedded && (
        <View style={base.head}>
          <Text accessibilityRole="header" style={base.heading}>Recent trades</Text>
          <Text style={styles.tag}>UTC+7</Text>
        </View>
      )}
      <View style={styles.tradeBody}>
        <View style={styles.tradeHeader}>
          <Text style={[base.eyebrow, styles.tradeCell]}>Time</Text>
          <Text style={[base.eyebrow, styles.tradeCell]}>Side</Text>
          <Text style={[base.eyebrow, styles.tradeCell, styles.right]}>Price</Text>
          <Text style={[base.eyebrow, styles.tradeCell, styles.right]}>Shares</Text>
        </View>
        {!visibleTrades.length && (
          <Text style={styles.empty}>{trades.length ? `No recent ${side} trades` : 'Waiting for trades'}</Text>
        )}
        <ScrollView style={styles.tradeScroll} nestedScrollEnabled>
          {visibleTrades.map(trade => (
            <View key={trade.id} style={styles.tradeRow}>
              <Text style={[styles.tradeCell, styles.tradeTime, base.numbers]}>{formatTime(trade.time)}</Text>
              <View style={[styles.tradeCell, styles.tradeSideCell]}>
                <View style={[styles.sideDot, trade.side === 'buy' ? styles.sideDotBuy : styles.sideDotSell]} />
                <Text style={[styles.tradeData, trade.side === 'buy' ? base.up : base.down]}>
                  {trade.side === 'buy' ? 'Buy' : 'Sell'}
                </Text>
              </View>
              <Text style={[styles.tradeCell, styles.tradeData, styles.right, base.numbers]}>{formatNumber(trade.price)}</Text>
              <Text style={[styles.tradeCell, styles.tradeShares, styles.right, base.numbers]}>{formatNumber(trade.quantity)}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
});

function parseWhole(value: string) {
  const trimmed = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(trimmed)) return NaN;
  const number = Number(trimmed.replace(/,/g, ''));
  return Number.isSafeInteger(number) && number > 0 ? number : NaN;
}

export function OrderTicket({
  symbol,
  last,
  live,
  pending,
  error,
  onPlace,
  visible = true,
  selectedPrice,
}: {
  symbol: SymbolCode;
  last?: number;
  live: boolean;
  pending: number;
  error?: string;
  onPlace: (side: Side, price: number, quantity: number) => void;
  visible?: boolean;
  selectedPrice?: { price: number; seq: number };
}) {
  const [side, setSide] = useState<Side>('buy');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [focusedField, setFocusedField] = useState<'price' | 'quantity' | null>(null);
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

  useEffect(() => {
    if (!selectedPrice) return;
    setPrice(String(selectedPrice.price));
    setInvalid(false);
  }, [selectedPrice]);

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
          {(['buy', 'sell'] as const).map(option => {
            const active = side === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSide(option)}
                style={[styles.sideButton, active && (option === 'buy' ? styles.buySelected : styles.sellSelected)]}
              >
                <Text style={[styles.sideText, active && (option === 'buy' ? base.up : base.down)]}>
                  {option === 'buy' ? 'Buy' : 'Sell'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.fields}>
          <View style={styles.field}>
            <View style={styles.fieldHead}>
              <Text style={base.label}>Limit price</Text>
              {last !== undefined && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Fill last price ${formatNumber(last)}`}
                  onPress={() => { setPrice(String(last)); setInvalid(false); }}
                >
                  <Text style={styles.lastAction}>Last</Text>
                </Pressable>
              )}
            </View>
            <View style={[styles.inputWrap, focusedField === 'price' && styles.inputFocused]}>
              <TextInput
                accessibilityLabel="Limit price"
                style={[styles.input, base.numbers]}
                value={price}
                onFocus={() => setFocusedField('price')}
                onBlur={() => setFocusedField(null)}
                onChangeText={text => { setPrice(text); setInvalid(false); }}
                placeholder={last === undefined ? 'VND' : formatNumber(last)}
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                inputMode="numeric"
              />
              <Text style={styles.unitSuffix}>VND</Text>
            </View>
          </View>
          <View style={styles.field}>
            <View style={styles.fieldHead}>
              <Text style={base.label}>Quantity</Text>
            </View>
            <View style={[styles.inputWrap, focusedField === 'quantity' && styles.inputFocused]}>
              <TextInput
                accessibilityLabel="Quantity"
                style={[styles.input, base.numbers]}
                value={quantity}
                onFocus={() => setFocusedField('quantity')}
                onBlur={() => setFocusedField(null)}
                onChangeText={text => { setQuantity(text); setInvalid(false); }}
                placeholder="0"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                inputMode="numeric"
              />
              <Text style={styles.unitSuffix}>SH</Text>
            </View>
          </View>
        </View>
        <View style={styles.presets}>
          {QUICK_QUANTITIES.map(preset => {
            const active = shares === preset;
            return (
              <Pressable
                key={preset}
                accessibilityRole="button"
                accessibilityLabel={`Set quantity ${formatNumber(preset)} shares`}
                onPress={() => { setQuantity(String(preset)); setInvalid(false); }}
                style={({ pressed }) => [styles.presetChip, active && styles.presetChipActive, pressed && styles.pressed]}
              >
                <Text style={[styles.presetText, base.numbers, active && styles.presetTextActive]}>
                  {formatNumber(preset)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.estimateWell}>
          <Text style={base.detail}>Order value</Text>
          <Text style={[styles.estimateValue, base.numbers]}>{valid ? `${formatNumber(value)} VND` : '—'}</Text>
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
            styles.submit,
            side === 'sell' && styles.submitSell,
            !canSubmit && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.submitText, side === 'sell' && styles.submitSellText]}>
            {pending > 0 ? 'Sending…' : `Review ${side} · ${symbol}`}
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
              tone={review?.side === 'sell' ? 'sell' : 'buy'}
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
                <Text style={[styles.reviewNumber, base.numbers]}>{formatNumber(review.price)} VND</Text>
              </View>
              <View style={styles.estimate}>
                <Text style={base.detail}>Quantity</Text>
                <Text style={[styles.reviewNumber, base.numbers]}>{formatNumber(review.shares)} shares</Text>
              </View>
              <View style={[styles.estimate, styles.reviewTotal]}>
                <Text style={base.detail}>Order value</Text>
                <Text style={[styles.reviewNumber, base.numbers]}>{formatNumber(review.value)} VND</Text>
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

export const PaperOrders = memo(function PaperOrders({
  orders,
  live,
  onCancel,
  emptyMessage = 'No paper orders yet',
}: {
  orders: Order[];
  emptyMessage?: string;
  live: boolean;
  onCancel: (id: string) => void;
}) {
  return (
    <View style={base.card}>
      <View style={base.head}>
        <Text accessibilityRole="header" style={base.heading}>Paper orders</Text>
        <Text style={[styles.tag, base.numbers]}>{orders.length} {orders.length === 1 ? 'ORDER' : 'ORDERS'}</Text>
      </View>
      {!orders.length && <Text style={styles.emptyOrders}>{emptyMessage}</Text>}
      {orders.map(order => {
        const execPrice = order.fillPrice ?? order.price;
        const notional = execPrice * order.quantity;
        return (
          <View key={order.id} style={styles.orderRow}>
            <InstrumentMark symbol={order.symbol} />
            <View style={styles.orderText}>
              <View style={styles.orderTitleRow}>
                <Text style={styles.orderSymbol}>{order.symbol}</Text>
                <View style={[styles.orderSidePill, order.side === 'buy' ? styles.buyPill : styles.sellPill]}>
                  <Text style={[styles.orderSideText, order.side === 'buy' ? base.up : base.down]}>{order.side}</Text>
                </View>
              </View>
              <Text style={[base.detail, base.numbers]}>
                {formatNumber(order.quantity)} shares @ {formatNumber(execPrice)} VND · {formatNumber(notional)} VND
              </Text>
            </View>
            <View style={[styles.statusBadge, order.status === 'filled' && styles.filled, order.status === 'open' && styles.open]}>
              <Text
                style={[
                  styles.orderStatusText,
                  order.status === 'filled' && styles.filledText,
                  order.status === 'open' && styles.openText,
                ]}
              >
                {order.status}
              </Text>
            </View>
            {order.status === 'open' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Cancel ${order.symbol} order`}
                disabled={!live}
                onPress={() => onCancel(order.id)}
                style={({ pressed }) => [styles.cancel, !live && styles.disabled, pressed && styles.pressed]}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  tag: {
    color: colors.secondary,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
    lineHeight: 14,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.65,
    borderRadius: 6,
  },
  mark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  largeMark: { width: 44, height: 44, borderRadius: 12 },
  letter: { fontSize: 15, fontWeight: '800' },
  largeLetter: { fontSize: 19 },
  pressed: { opacity: 0.72 },
  imbalanceWrap: { paddingHorizontal: 14, paddingBottom: 10, gap: 5 },
  imbalanceTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 2,
    backgroundColor: colors.surface,
  },
  imbalanceBid: { height: '100%', backgroundColor: colors.greenSolid, borderRadius: 2 },
  imbalanceAsk: { height: '100%', backgroundColor: colors.redSolid, borderRadius: 2 },
  imbalanceLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  imbalanceText: { fontSize: 10, fontWeight: '700' },
  bookBody: { paddingHorizontal: 12, paddingBottom: 12 },
  bookLabels: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingBottom: 6 },
  bookLabel: { flex: 1 },
  right: { textAlign: 'right' },
  bookRow: {
    minHeight: 21,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    borderRadius: 3,
  },
  depth: { position: 'absolute', right: 0, top: 1, bottom: 1, borderRadius: 3 },
  askDepth: { backgroundColor: colors.redDepth },
  bidDepth: { backgroundColor: colors.greenDepth },
  bookValue: { flex: 1, lineHeight: 18, fontSize: 11, fontWeight: '700', color: colors.ink },
  bookSize: { textAlign: 'right', fontWeight: '500', color: colors.ink },
  bookTotal: { textAlign: 'right', fontWeight: '500', color: colors.secondary },
  spread: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  midLabel: { color: colors.ink, fontVariant: ['tabular-nums'], fontWeight: '800', fontSize: 14 },
  spreadTrigger: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 6 },
  helpIcon: {
    width: 18,
    height: 18,
    lineHeight: 18,
    textAlign: 'center',
    borderRadius: 9,
    backgroundColor: colors.blueTint,
    color: colors.blueDark,
    fontSize: 11,
    fontWeight: '800',
  },
  tooltip: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 6,
    width: 224,
    maxWidth: '100%',
    padding: 10,
    gap: 3,
    borderRadius: 10,
    backgroundColor: colors.surfaceHover,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
  },
  tooltipTitle: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  tooltipText: { color: colors.secondary, fontSize: 12, lineHeight: 17 },
  tradeBody: { paddingHorizontal: 14, paddingBottom: 10 },
  tradeHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 28, paddingHorizontal: 4, borderBottomWidth: 1, borderColor: colors.rule },
  tradeScroll: { maxHeight: 204 },
  tradeRow: {
    flexDirection: 'row',
    paddingHorizontal: 4,
    height: 32,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: colors.rule,
  },
  tradeCell: { flex: 1 },
  tradeSideCell: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sideDot: { width: 6, height: 6, borderRadius: 3 },
  sideDotBuy: { backgroundColor: colors.green },
  sideDotSell: { backgroundColor: colors.red },
  tradeTime: { color: colors.muted, fontSize: 11 },
  tradeData: { color: colors.ink, fontSize: 11, fontWeight: '700' },
  tradeShares: { color: colors.secondary, fontSize: 11, fontWeight: '600' },
  empty: { color: colors.muted, fontSize: 13, paddingVertical: 18, textAlign: 'center' },
  ticketBody: { paddingHorizontal: 14, paddingBottom: 15, gap: 11 },
  sides: {
    backgroundColor: colors.surface,
    padding: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    gap: 4,
  },
  sideButton: {
    flex: 1,
    minHeight: 35,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  sideText: { color: colors.secondary, fontWeight: '700', fontSize: 13 },
  buySelected: { backgroundColor: colors.greenTint, borderColor: colors.greenBorder },
  sellSelected: { backgroundColor: colors.redTint, borderColor: colors.redBorder },
  fields: { flexDirection: 'row', gap: 9 },
  field: { flex: 1, minWidth: 0, gap: 5 },
  fieldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 16 },
  lastAction: { color: colors.blueBright, fontSize: 11, fontWeight: '700' },
  inputWrap: {
    minHeight: 42,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 9,
    backgroundColor: colors.input,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inputFocused: { borderColor: colors.blueBright },
  input: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 14, fontWeight: '700', paddingVertical: 8 },
  unitSuffix: { color: colors.muted, fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  presets: { flexDirection: 'row', gap: 6 },
  presetChip: {
    flex: 1,
    minHeight: 30,
    borderRadius: 7,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: { backgroundColor: colors.blueTint, borderColor: colors.blueBorder },
  presetText: { color: colors.secondary, fontSize: 11, fontWeight: '700' },
  presetTextActive: { color: colors.blueDark },
  estimateWell: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  estimateValue: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  estimate: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 7 },
  reviewDetails: {
    padding: 13,
    borderRadius: 11,
    gap: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reviewNumber: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  reviewTotal: { paddingTop: 9, borderTopWidth: 1, borderColor: colors.border },
  error: { fontSize: 12, color: colors.red, lineHeight: 17 },
  submit: {
    backgroundColor: colors.greenSolid,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 10,
  },
  submitSell: { backgroundColor: colors.redSolid },
  disabled: { opacity: 0.45 },
  submitText: { color: colors.greenInk, fontWeight: '800', fontSize: 13 },
  submitSellText: { color: '#FFFFFF' },
  emptyOrders: { color: colors.muted, fontSize: 13, paddingHorizontal: 16, paddingBottom: 18 },
  orderRow: {
    paddingHorizontal: 15,
    paddingVertical: 11,
    gap: 10,
    minHeight: 60,
    borderTopWidth: 1,
    borderColor: colors.rule,
    flexDirection: 'row',
    alignItems: 'center',
  },
  orderText: { flex: 1, minWidth: 0, gap: 3 },
  orderTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  orderSymbol: { color: colors.ink, fontWeight: '800', fontSize: 14 },
  orderSidePill: { paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1 },
  buyPill: { backgroundColor: colors.greenTint, borderColor: colors.greenBorder },
  sellPill: { backgroundColor: colors.redTint, borderColor: colors.redBorder },
  orderSideText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  statusBadge: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  orderStatusText: { color: colors.secondary, textTransform: 'capitalize', fontSize: 11, fontWeight: '700' },
  filled: { backgroundColor: colors.greenTint, borderColor: colors.greenBorder },
  filledText: { color: colors.green },
  open: { backgroundColor: colors.blueTint, borderColor: colors.blueBorder },
  openText: { color: colors.blueDark },
  cancel: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 7,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  cancelText: { color: colors.ink, fontWeight: '700', fontSize: 11 },
});
