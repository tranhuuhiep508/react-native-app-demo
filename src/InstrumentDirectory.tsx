import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SYMBOLS } from '../shared/protocol';
import type { SymbolCode } from '../shared/protocol';
import { CheckIcon, ChevronIcon, CloseIcon, SearchIcon } from './Icons';
import { InstrumentMark } from './TradingPanels';
import type { Screen } from './navigation';
import { base, colors, formatNumber, instruments } from './theme';

type DirectoryProps = {
  selected: SymbolCode;
  locked: boolean;
  onSelect: (symbol: SymbolCode) => void;
};

const sortedSymbols = [...SYMBOLS].sort();
const sectors = ['All', ...Array.from(new Set(sortedSymbols.map(s => instruments[s].sector))).sort()];

function normalize(query: string) {
  return query.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

function useTickerSearch(query: string, sector = 'All') {
  return useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return sortedSymbols.filter(symbol => {
      const { name, sector: itemSector } = instruments[symbol];
      if (sector !== 'All' && itemSector !== sector) return false;
      const searchable = normalize(`${symbol} ${name} ${itemSector} HOSE`);
      return words.every(word => searchable.includes(word));
    });
  }, [query, sector]);
}

function TickerSearch({ query, setQuery, inline = false }: { query: string; setQuery: (value: string) => void; inline?: boolean }) {
  return (
    <View style={[styles.searchBox, inline && styles.inlineSearch]}>
      <View style={styles.searchIcon}>
        <SearchIcon size={15} color={colors.muted} />
      </View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        accessibilityLabel="Search by ticker or company"
        placeholder="Search ticker, company, or sector"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.search}
      />
      {query.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear ticker search" onPress={() => setQuery('')} style={styles.clear}>
          <CloseIcon size={12} color={colors.secondary} />
        </Pressable>
      )}
    </View>
  );
}

function InstrumentRows({
  symbols,
  selected,
  locked,
  onSelect,
  compact = false,
  activePrice,
  activeChangePercent,
}: DirectoryProps & {
  symbols: SymbolCode[];
  compact?: boolean;
  activePrice?: number;
  activeChangePercent?: number;
}) {
  if (symbols.length === 0) return <Text style={styles.empty}>No tickers match your filter.</Text>;

  return symbols.map(symbol => {
    const active = symbol === selected;
    const { name, sector } = instruments[symbol];
    const disabled = locked && !active;
    const showQuote = !compact && active && activePrice !== undefined;

    return (
      <Pressable
        key={symbol}
        accessibilityRole="button"
        accessibilityLabel={`${symbol}, ${name}, HOSE${active ? ', current ticker' : ''}`}
        disabled={disabled}
        onPress={() => onSelect(symbol)}
        style={({ pressed }) => [
          styles.row,
          compact && styles.compactRow,
          active && styles.currentRow,
          (pressed || disabled) && styles.dimmed,
        ]}
      >
        <InstrumentMark symbol={symbol} />
        <View style={styles.rowText}>
          <View style={styles.symbolLine}>
            <Text style={styles.symbol}>{symbol}</Text>
            <View style={styles.exchangePill}>
              <Text style={styles.exchangeText}>HOSE</Text>
            </View>
          </View>
          <Text style={base.detail} numberOfLines={1}>{name}</Text>
        </View>
        {showQuote && (
          <View style={styles.rowQuote}>
            <Text style={[styles.rowPrice, base.numbers]}>{formatNumber(activePrice)}</Text>
            {activeChangePercent !== undefined && (
              <Text style={[styles.rowDelta, base.numbers, activeChangePercent < 0 ? base.down : base.up]}>
                {activeChangePercent >= 0 ? '+' : '−'}{Math.abs(activeChangePercent).toFixed(2)}%
              </Text>
            )}
          </View>
        )}
        {!compact && (
          <View style={styles.sectorPill}>
            <Text style={styles.sector} numberOfLines={1}>{sector}</Text>
          </View>
        )}
        <View style={styles.rowAction}>
          {active ? (
            <CheckIcon size={14} color={colors.green} />
          ) : (
            <ChevronIcon size={12} color={colors.muted} direction="right" />
          )}
        </View>
      </Pressable>
    );
  });
}

export const InstrumentDirectory = memo(function InstrumentDirectory({
  activePrice,
  activeChangePercent,
  ...props
}: DirectoryProps & {
  activePrice?: number;
  activeChangePercent?: number;
}) {
  const [query, setQuery] = useState('');
  const [sector, setSector] = useState('All');
  const symbols = useTickerSearch(query, sector);

  return (
    <View style={[base.card, styles.directory]}>
      <View style={styles.directoryHead}>
        <View>
          <Text accessibilityRole="header" style={styles.directoryTitle}>Vietnam equities</Text>
          <Text style={base.detail} accessibilityLiveRegion="polite">
            {symbols.length} {symbols.length === 1 ? 'listing' : 'listings'} on HOSE
          </Text>
        </View>
        <TickerSearch query={query} setQuery={setQuery} inline />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.sectorTrack}
        style={styles.sectorScroll}
      >
        {sectors.map(item => {
          const active = sector === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setSector(item)}
              style={({ pressed }) => [styles.sectorChip, active && styles.sectorChipActive, pressed && styles.dimmed]}
            >
              <Text style={[styles.sectorChipText, active && styles.sectorChipTextActive]}>{item}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {props.locked && <Text style={styles.notice}>Switch tickers when the benchmark finishes.</Text>}
      <InstrumentRows
        {...props}
        symbols={symbols}
        activePrice={activePrice}
        activeChangePercent={activeChangePercent}
      />
    </View>
  );
});

export const TickerPicker = memo(function TickerPicker({ selected, locked, screen, onSelect }: DirectoryProps & { screen: Screen }) {
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [anchor, setAnchor] = useState<{ left: number; top: number }>();
  const [query, setQuery] = useState('');
  const symbols = useTickerSearch(query);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const panelWidth = Math.min(416, width - 24);
  const top = anchor ? Math.min(anchor.top, Math.max(insets.top + 8, height - insets.bottom - 220)) : 0;
  const activeItem = instruments[selected];

  useEffect(() => setAnchor(undefined), [screen]);

  function open() {
    setQuery('');
    trigger.current?.measureInWindow((x, y, buttonWidth, buttonHeight) => {
      setAnchor({ left: x + buttonWidth, top: y + buttonHeight + 8 });
    });
  }

  function close() {
    setAnchor(undefined);
  }

  function select(symbol: SymbolCode) {
    close();
    onSelect(symbol);
  }

  return (
    <>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={`Choose ticker. Current ticker ${selected}`}
        aria-expanded={anchor !== undefined}
        onPress={open}
        style={({ pressed }) => [styles.trigger, pressed && styles.dimmed]}
      >
        <View style={[styles.triggerDot, { backgroundColor: activeItem.foreground }]} />
        <Text style={styles.triggerSymbol}>{selected}</Text>
        <Text style={styles.triggerExchange}>HOSE</Text>
        <ChevronIcon size={11} color={colors.secondary} direction="down" />
      </Pressable>
      <Modal
        accessibilityLabel="Choose ticker"
        transparent
        statusBarTranslucent={Platform.OS === 'android'}
        visible={anchor !== undefined}
        animationType="fade"
        onRequestClose={close}
      >
        <View style={styles.overlay}>
          <View
            accessible={false}
            style={styles.backdrop}
            onStartShouldSetResponder={() => true}
            onResponderRelease={close}
          />
          {anchor && (
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={close}
              style={[
                styles.dropdown,
                {
                  width: panelWidth,
                  left: Math.max(12, Math.min(anchor.left - panelWidth, width - panelWidth - 12)),
                  top,
                  maxHeight: Math.min(500, height - top - insets.bottom - 12),
                },
              ]}
            >
              <View style={styles.dropHead}>
                <Text accessibilityRole="header" style={styles.directoryTitle}>Choose ticker</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close ticker picker" onPress={close} style={styles.closeModal}>
                  <CloseIcon size={13} color={colors.secondary} />
                </Pressable>
              </View>
              <TickerSearch query={query} setQuery={setQuery} />
              {locked && <Text style={styles.noticeInline}>Switch tickers when the benchmark finishes.</Text>}
              <ScrollView keyboardShouldPersistTaps="handled" style={styles.results}>
                <InstrumentRows compact symbols={symbols} selected={selected} locked={locked} onSelect={select} />
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    </>
  );
});

const styles = StyleSheet.create({
  directory: { overflow: 'hidden' },
  directoryHead: {
    padding: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  directoryTitle: { color: colors.ink, fontSize: 16, fontWeight: '800', letterSpacing: -0.3 },
  sectorScroll: { flexGrow: 0, marginBottom: 10 },
  sectorTrack: { paddingHorizontal: 16, gap: 6 },
  sectorChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectorChipActive: { backgroundColor: colors.blueTint, borderColor: colors.blueBorder },
  sectorChipText: { color: colors.secondary, fontSize: 11, fontWeight: '700' },
  sectorChipTextActive: { color: colors.blueDark },
  searchBox: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 10,
    backgroundColor: colors.input,
  },
  inlineSearch: { flexGrow: 1, flexBasis: 240, maxWidth: 360 },
  searchIcon: { paddingLeft: 11 },
  search: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 13, paddingHorizontal: 9, paddingVertical: 9 },
  clear: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  closeModal: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderColor: colors.rule,
  },
  compactRow: { minHeight: 54, paddingHorizontal: 8, gap: 10, borderRadius: 9, borderTopWidth: 0, marginBottom: 2 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  symbolLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  symbol: { color: colors.ink, fontSize: 14, fontWeight: '800', letterSpacing: -0.2 },
  exchangePill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  exchangeText: { color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.4 },
  rowQuote: { alignItems: 'flex-end', marginRight: 4 },
  rowPrice: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  rowDelta: { fontSize: 10, fontWeight: '700' },
  sectorPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: colors.surface,
    maxWidth: '30%',
  },
  sector: { color: colors.secondary, fontSize: 11, fontWeight: '600' },
  rowAction: { width: 20, alignItems: 'center', justifyContent: 'center' },
  currentRow: { backgroundColor: colors.surfaceHover },
  empty: { padding: 20, color: colors.muted, fontSize: 13, textAlign: 'center' },
  notice: { paddingHorizontal: 16, paddingBottom: 10, color: colors.amber, fontSize: 12 },
  noticeInline: { color: colors.amber, fontSize: 12 },
  dimmed: { opacity: 0.65 },
  trigger: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 9,
  },
  triggerDot: { width: 7, height: 7, borderRadius: 4 },
  triggerSymbol: { color: colors.ink, fontSize: 13, fontWeight: '800', letterSpacing: -0.2 },
  triggerExchange: { color: colors.muted, fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  overlay: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(2, 6, 14, 0.58)' },
  dropdown: {
    position: 'absolute',
    padding: 12,
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: '#111927',
    boxShadow: '0 18px 44px rgba(0, 0, 0, 0.55)',
  },
  dropHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 2 },
  results: { flexGrow: 0, flexShrink: 1 },
});
