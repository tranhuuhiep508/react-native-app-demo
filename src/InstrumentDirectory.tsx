import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SYMBOLS } from '../shared/protocol';
import type { SymbolCode } from '../shared/protocol';
import { InstrumentMark } from './TradingPanels';
import type { Screen } from './navigation';
import { base, colors, instruments } from './theme';

type DirectoryProps = {
  selected: SymbolCode;
  locked: boolean;
  onSelect: (symbol: SymbolCode) => void;
};

const sortedSymbols = [...SYMBOLS].sort();

function normalize(query: string) {
  return query.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

function useTickerSearch(query: string) {
  return useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return sortedSymbols.filter(symbol => {
      const { name, sector } = instruments[symbol];
      const searchable = normalize(`${symbol} ${name} ${sector} HOSE`);
      return words.every(word => searchable.includes(word));
    });
  }, [query]);
}

function TickerSearch({ query, setQuery, inline = false }: { query: string; setQuery: (value: string) => void; inline?: boolean }) {
  return (
    <View style={[styles.searchBox, inline && styles.inlineSearch]}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        accessibilityLabel="Search by ticker or company"
        placeholder="Search by ticker or company"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.search}
      />
      {query.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear ticker search" onPress={() => setQuery('')} style={styles.clear}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

function InstrumentRows({ symbols, selected, locked, onSelect, compact = false }: DirectoryProps & {
  symbols: SymbolCode[];
  compact?: boolean;
}) {
  if (symbols.length === 0) return <Text style={styles.empty}>No tickers match your search.</Text>;

  return symbols.map(symbol => {
    const active = symbol === selected;
    const { name, sector } = instruments[symbol];
    const disabled = locked && !active;
    return (
      <Pressable
        key={symbol}
        accessibilityRole="button"
        accessibilityLabel={`${symbol}, ${name}, HOSE${active ? ', current ticker' : ''}`}
        disabled={disabled}
        onPress={() => onSelect(symbol)}
        style={({ pressed }) => [
          styles.row, compact && styles.compactRow, active && styles.currentRow,
          (pressed || disabled) && styles.dimmed,
        ]}
      >
        <InstrumentMark symbol={symbol} />
        <View style={styles.rowText}>
          <Text style={styles.symbol}>{symbol}</Text>
          <Text style={base.detail} numberOfLines={1}>{name}</Text>
        </View>
        <Text style={styles.sector} numberOfLines={1}>{compact ? 'HOSE' : sector}</Text>
        <Text style={[styles.arrow, active && styles.activeArrow]}>{active ? '✓' : '›'}</Text>
      </Pressable>
    );
  });
}

export const InstrumentDirectory = memo(function InstrumentDirectory(props: DirectoryProps) {
  const [query, setQuery] = useState('');
  const symbols = useTickerSearch(query);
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
      {props.locked && <Text style={styles.notice}>Switch tickers when the benchmark finishes.</Text>}
      <InstrumentRows {...props} symbols={symbols} />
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
  const panelWidth = Math.min(408, width - 24);
  const top = anchor ? Math.min(anchor.top, Math.max(insets.top + 8, height - insets.bottom - 212)) : 0;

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
        <Text style={styles.triggerExchange}>HOSE</Text>
        <Text style={styles.symbol}>{selected}</Text>
        <View style={styles.caret} />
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
                  maxHeight: Math.min(496, height - top - insets.bottom - 12),
                },
              ]}
            >
              <View style={styles.dropHead}>
                <Text accessibilityRole="header" style={styles.directoryTitle}>Choose ticker</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close ticker picker" onPress={close} style={styles.clear}>
                  <Text style={styles.closeText}>×</Text>
                </Pressable>
              </View>
              <TickerSearch query={query} setQuery={setQuery} />
              {locked && <Text style={base.detail}>Switch tickers when the benchmark finishes.</Text>}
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
    padding: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12,
  },
  directoryTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  searchBox: {
    minHeight: 42, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: colors.border, borderRadius: 9, backgroundColor: '#f7f9fc',
  },
  inlineSearch: { flexGrow: 1, flexBasis: 232, maxWidth: 360 },
  search: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 14, paddingHorizontal: 12, paddingVertical: 10 },
  clear: { width: 42, height: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: colors.secondary, fontSize: 22 },
  row: {
    minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 9,
    borderTopWidth: 1, borderColor: colors.rule,
  },
  compactRow: { minHeight: 56, paddingHorizontal: 8, gap: 9, borderRadius: 7 },
  rowText: { flex: 1, minWidth: 0 },
  symbol: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  sector: { color: colors.secondary, fontSize: 11, flexShrink: 1, maxWidth: '30%' },
  arrow: { width: 18, textAlign: 'center', color: colors.muted, fontSize: 19 },
  activeArrow: { color: colors.blueDark, fontSize: 15 },
  currentRow: { backgroundColor: '#f0f5ff' },
  empty: { padding: 16, color: colors.secondary, fontSize: 13 },
  notice: { paddingHorizontal: 16, paddingBottom: 10, color: colors.amber, fontSize: 12 },
  dimmed: { opacity: 0.55 },
  trigger: {
    minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: '#ced9e7', borderRadius: 9,
  },
  triggerExchange: { color: colors.secondary, fontSize: 10, fontWeight: '800' },
  caret: { width: 6, height: 6, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: colors.secondary, transform: [{ rotate: '45deg' }], marginBottom: 3 },
  overlay: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14, 27, 46, 0.18)' },
  dropdown: {
    position: 'absolute', padding: 12, gap: 9, borderRadius: 13, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.paper, boxShadow: '0 12px 38px rgba(19, 36, 60, 0.20)',
  },
  dropHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 3 },
  results: { flexGrow: 0, flexShrink: 1 },
});
