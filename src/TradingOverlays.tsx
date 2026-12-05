import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Side } from '../shared/protocol';
import { base, colors } from './theme';

export type MarketFilters = { depth: 5 | 10; side: 'all' | Side };

export const defaultMarketFilters: MarketFilters = { depth: 10, side: 'all' };

const tradeLabels = { all: 'All trades', buy: 'Buys only', sell: 'Sells only' };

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
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title.toLowerCase()}`} onPress={onClose} style={styles.close}>
              <Text style={styles.closeText}>×</Text>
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
  tone?: 'primary' | 'secondary' | 'sell';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action, tone === 'primary' && styles.primary, tone === 'sell' && styles.sell,
        (disabled || pressed) && styles.dimmed,
      ]}
    >
      <Text style={[styles.actionText, tone !== 'secondary' && styles.primaryText]}>{label}</Text>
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
      style={[styles.choice, selected && styles.choiceSelected]}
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
        <View accessible={false} style={styles.filterIcon}>
          <View style={styles.filterLine} />
          <View style={[styles.filterLine, styles.filterMiddle]} />
          <View style={[styles.filterLine, styles.filterShort]} />
        </View>
        <View>
          <Text style={styles.triggerLabel}>Market filters</Text>
          <Text style={base.label}>{filters.depth} levels · {tradeLabels[filters.side]}</Text>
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
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(16, 30, 51, 0.52)' },
  surface: {
    width: '100%', maxWidth: 440, maxHeight: '94%', padding: 18, backgroundColor: colors.paper,
    borderRadius: 16, borderWidth: 1, borderColor: colors.border, gap: 14,
  },
  sheet: { maxWidth: 540, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flexShrink: 1, color: colors.ink, fontSize: 20, fontWeight: '800' },
  close: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.canvas,
  },
  closeText: { color: colors.secondary, fontSize: 23, lineHeight: 27 },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: 17 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' },
  action: {
    minHeight: 44, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center', justifyContent: 'center',
    borderRadius: 8, backgroundColor: colors.canvas,
  },
  actionText: { color: colors.ink, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  primary: { backgroundColor: colors.blue },
  sell: { backgroundColor: colors.red },
  primaryText: { color: colors.paper },
  dimmed: { opacity: 0.6 },
  field: { gap: 6 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choice: {
    minHeight: 44, justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.paper,
  },
  choiceSelected: { borderColor: colors.blue, backgroundColor: colors.blueTint },
  selectedText: { color: colors.blueDark },
  trigger: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 11, paddingVertical: 5,
    borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.paper,
  },
  triggerLabel: { color: colors.ink, fontWeight: '700', fontSize: 12 },
  filterIcon: { alignItems: 'center', gap: 3 },
  filterLine: { width: 14, height: 2, borderRadius: 1, backgroundColor: colors.blue },
  filterMiddle: { width: 10 },
  filterShort: { width: 6 },
});
