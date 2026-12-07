import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Side } from '../shared/protocol';
import { CloseIcon, SlidersIcon } from './Icons';
import { base, colors } from './theme';

export type MarketFilters = { depth: 5 | 10; side: 'all' | Side };

export const defaultMarketFilters: MarketFilters = { depth: 10, side: 'all' };

const tradeLabels = { all: 'All trades', buy: 'Buys only', sell: 'Sells only' };
const shortTradeLabels = { all: 'All', buy: 'Buys', sell: 'Sells' };

export function TradingOverlay({ title, visible, sheet = false, onClose, children, actions }: {
  title: string;
  visible: boolean;
  sheet?: boolean;
  onClose: () => void;
  children: ReactNode;
  actions: ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      accessibilityLabel={title}
      transparent
      visible={visible}
      animationType={sheet ? 'slide' : 'fade'}
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, sheet && styles.sheetOverlay]}>
        <View
          accessible={false}
          onStartShouldSetResponder={() => true}
          onResponderRelease={onClose}
          style={styles.backdrop}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={[
            styles.surface,
            sheet && styles.sheet,
            sheet && { paddingBottom: Math.max(insets.bottom, 18) },
          ]}
        >
          {sheet && <View style={styles.handle} />}
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Close ${title.toLowerCase()}`}
              onPress={onClose}
              style={({ pressed }) => [styles.close, pressed && styles.dimmed]}
            >
              <CloseIcon size={14} color={colors.secondary} />
            </Pressable>
          </View>
          <ScrollView bounces={false} style={styles.body} contentContainerStyle={styles.bodyContent}>
            {children}
          </ScrollView>
          <View style={styles.actions}>{actions}</View>
        </View>
      </View>
    </Modal>
  );
}

export function OverlayButton({ label, onPress, tone = 'secondary', disabled = false }: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'secondary' | 'buy' | 'sell';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        tone === 'primary' && styles.primary,
        tone === 'buy' && styles.buy,
        tone === 'sell' && styles.sell,
        (disabled || pressed) && styles.dimmed,
      ]}
    >
      <Text
        style={[
          styles.actionText,
          tone === 'primary' && styles.primaryText,
          tone === 'buy' && styles.buyText,
          tone === 'sell' && styles.primaryText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function FilterChoice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      {...(Platform.OS === 'web' ? { 'aria-pressed': selected } : {})}
      onPress={onPress}
      style={({ pressed }) => [styles.choice, selected && styles.choiceSelected, pressed && styles.dimmed]}
    >
      <Text style={[styles.actionText, selected && styles.selectedText]}>{label}</Text>
    </Pressable>
  );
}

export function MarketFilterControl({ filters, onChange, visible = true }: {
  filters: MarketFilters;
  onChange: (filters: MarketFilters) => void;
  visible?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    if (!visible) setOpen(false);
  }, [visible]);

  function showFilters() {
    setDraft(filters);
    setOpen(true);
  }

  function applyFilters() {
    onChange(draft);
    setOpen(false);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Market filters"
        accessibilityHint={`${filters.depth} levels per side. ${tradeLabels[filters.side]}.`}
        aria-expanded={open}
        onPress={showFilters}
        style={({ pressed }) => [styles.trigger, pressed && styles.dimmed]}
      >
        <SlidersIcon size={14} color={colors.blueBright} />
        <Text style={styles.triggerLabel}>Filters</Text>
        <View style={styles.triggerBadge}>
          <Text style={[styles.triggerBadgeText, base.numbers]}>
            {filters.depth}L · {shortTradeLabels[filters.side]}
          </Text>
        </View>
      </Pressable>
      <TradingOverlay
        title="Market filters"
        visible={open && visible}
        sheet
        onClose={() => setOpen(false)}
        actions={
          <>
            <OverlayButton label="Reset" onPress={() => setDraft(defaultMarketFilters)} />
            <OverlayButton label="Apply filters" tone="primary" onPress={applyFilters} />
          </>
        }
      >
        <View style={styles.field}>
          <Text accessibilityRole="header" style={base.heading}>Order book depth</Text>
          <Text style={base.detail}>Choose how many price levels to show on each side.</Text>
          <View style={styles.choices}>
            {([5, 10] as const).map(depth => (
              <FilterChoice key={depth} label={`${depth} levels`} selected={draft.depth === depth} onPress={() => setDraft({ ...draft, depth })} />
            ))}
          </View>
        </View>
        <View style={styles.field}>
          <Text accessibilityRole="header" style={base.heading}>Recent trades</Text>
          <View style={styles.choices}>
            {(['all', 'buy', 'sell'] as const).map(side => (
              <FilterChoice key={side} label={tradeLabels[side]} selected={draft.side === side} onPress={() => setDraft({ ...draft, side })} />
            ))}
          </View>
        </View>
      </TradingOverlay>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14 },
  sheetOverlay: { justifyContent: 'flex-end', paddingBottom: 0 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(2, 6, 14, 0.74)' },
  surface: {
    width: '100%', maxWidth: 440, maxHeight: '94%', padding: 18, backgroundColor: '#111927',
    borderRadius: 16, borderWidth: 1, borderColor: colors.borderStrong, gap: 14,
    boxShadow: '0 20px 48px rgba(0, 0, 0, 0.55)',
  },
  sheet: { maxWidth: 540, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  handle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong,
    alignSelf: 'center', marginTop: -4,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flexShrink: 1, color: colors.ink, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  close: {
    width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end', paddingTop: 4 },
  action: {
    minHeight: 42, paddingHorizontal: 15, paddingVertical: 8, alignItems: 'center', justifyContent: 'center',
    borderRadius: 9, backgroundColor: '#1A2538', borderWidth: 1, borderColor: colors.border,
  },
  actionText: { color: colors.ink, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  primary: { backgroundColor: colors.blue, borderColor: colors.blue },
  buy: { backgroundColor: colors.greenSolid, borderColor: colors.greenSolid },
  sell: { backgroundColor: colors.redSolid, borderColor: colors.redSolid },
  primaryText: { color: '#FFFFFF' },
  buyText: { color: colors.greenInk, fontWeight: '800' },
  dimmed: { opacity: 0.65 },
  field: { gap: 7 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  choice: {
    minHeight: 40, justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 9,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  choiceSelected: { borderColor: colors.blueBorder, backgroundColor: colors.blueTint },
  selectedText: { color: colors.blueDark },
  trigger: {
    minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10,
    borderRadius: 9, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  triggerLabel: { color: colors.ink, fontWeight: '700', fontSize: 12 },
  triggerBadge: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.border,
  },
  triggerBadgeText: { color: colors.secondary, fontSize: 10, fontWeight: '700' },
});
