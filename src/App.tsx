import { memo, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import type { SymbolCode } from '../shared/protocol';
import { BrandLogoMark, MarketsIcon, OrdersIcon, TradeIcon } from './Icons';
import { TickerPicker } from './InstrumentDirectory';
import { TradeScreen } from './TradeScreen';
import { MarketsScreen, OrdersScreen } from './WorkspaceScreens';
import { feedUrl } from './config';
import { useNavigation } from './navigation';
import type { Screen } from './navigation';
import { base, colors, formatNumber } from './theme';
import { TradingClient } from './trading-client';

const connectionLabels = {
  connecting: 'Connecting',
  loading: 'Syncing ticker',
  live: 'Simulation live',
  stale: 'Syncing ticker',
  reconnecting: 'Reconnecting',
};

const destinations = [
  { screen: 'markets', name: 'Markets', Icon: MarketsIcon },
  { screen: 'trade', name: 'Trade', Icon: TradeIcon },
  { screen: 'orders', name: 'Orders', Icon: OrdersIcon },
] as const;

function Brand({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <View style={styles.brand} accessibilityLabel="Market Lab">
      <BrandLogoMark compact={compact} />
      <View style={styles.brandText}>
        <Text style={[styles.brandName, dark && styles.brandDark, compact && styles.brandCompact]}>Market Lab</Text>
        {dark && <Text style={styles.brandSub}>HOSE · PAPER</Text>}
      </View>
    </View>
  );
}

const ScreenNavigation = memo(function ScreenNavigation({ screen, horizontal, openOrders, onNavigate }: {
  screen: Screen;
  horizontal: boolean;
  openOrders: number;
  onNavigate: (screen: Screen) => void;
}) {
  return (
    <View role="navigation" accessibilityLabel="Main navigation" style={[styles.navigation, horizontal && styles.navigationMobile]}>
      {destinations.map(({ screen: dest, name, Icon }) => {
        const selected = dest === screen;
        const iconColor = selected ? colors.green : colors.secondary;
        return (
          <Pressable
            key={dest}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected }}
            {...(Platform.OS === 'web' ? { 'aria-current': selected ? 'page' : undefined } : {})}
            onPress={() => onNavigate(dest)}
            style={({ pressed }) => [
              styles.navButton,
              horizontal && styles.navButtonMobile,
              selected && (horizontal ? styles.navSelectedMobile : styles.navSelected),
              pressed && styles.pressed,
            ]}
          >
            {!horizontal && selected && <View style={styles.navAccent} />}
            {horizontal && selected && <View style={styles.navAccentTop} />}
            <View style={styles.navIconWrap}>
              <Icon size={horizontal ? 18 : 17} color={iconColor} />
              {horizontal && dest === 'orders' && openOrders > 0 && (
                <View style={styles.mobileBadge}>
                  <Text style={styles.mobileBadgeText}>{openOrders > 9 ? '9+' : openOrders}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.navText, horizontal && styles.navLabelMobile, selected && styles.navTextSelected]}>
              {name}
            </Text>
            {!horizontal && dest === 'orders' && openOrders > 0 && (
              <Text style={[styles.navCount, base.numbers]}>{openOrders}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
});

function ScreenScroll({ visible = true, children }: { visible?: boolean; children: ReactNode }) {
  return (
    <ScrollView
      style={[styles.scroll, !visible && styles.hidden]}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.scrollInner}
    >
      <View style={styles.content}>{children}</View>
    </ScrollView>
  );
}

function Workspace() {
  const [client] = useState(() => new TradingClient(feedUrl()));
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const { width } = useWindowDimensions();
  const desktop = width >= 992;
  const compactHeader = width < 480;
  const { screen, navigate } = useNavigation();
  const [tradeOpened, setTradeOpened] = useState(screen === 'trade');
  const live = state.connection === 'live';
  const benchmarkRunning = state.benchmarkStarting || (state.benchmark !== undefined && state.benchmark.phase !== 'complete');

  const orderSummary = useMemo(() => {
    let open = 0;
    let filled = 0;
    for (const order of state.orders) {
      if (order.status === 'open') open++;
      else if (order.status === 'filled') filled++;
    }
    return { open, filled, total: state.orders.length };
  }, [state.orders]);

  useEffect(() => {
    client.start();
    return client.stop;
  }, [client]);

  useEffect(() => {
    if (screen === 'trade') setTradeOpened(true);
  }, [screen]);

  const selectTicker = useCallback((symbol: SymbolCode) => {
    client.selectSymbol(symbol);
    if (client.getSnapshot().symbol === symbol) navigate('trade');
  }, [client, navigate]);
  const openOrdersScreen = useCallback(() => navigate('orders'), [navigate]);
  const openTradeScreen = useCallback(() => navigate('trade'), [navigate]);

  const statusText = compactHeader && live ? 'Live' : connectionLabels[state.connection];

  return (
    <SafeAreaView edges={['top', 'right', 'left']} style={styles.shell}>
      <StatusBar barStyle="light-content" />
      <View style={styles.layout}>
        {desktop && (
          <View style={styles.sidebar}>
            <Brand dark />
            <ScreenNavigation screen={screen} horizontal={false} openOrders={orderSummary.open} onNavigate={navigate} />
            <View style={styles.sidebarFooter}>
              <View style={styles.footerHead}>
                <View style={[styles.paperDot, !live && styles.paperDotWarn]} />
                <Text style={styles.sidebarFooterTitle}>Paper session</Text>
              </View>
              <Text style={[styles.sidebarFooterMeta, base.numbers]}>
                {state.feedRate > 0 ? `${formatNumber(state.feedRate)} events/s` : 'HOSE Simulator'}
              </Text>
            </View>
          </View>
        )}
        <View style={styles.workspace}>
          <View style={styles.topBar}>
            {desktop ? (
              <View style={styles.marketContext}>
                <View style={styles.hosePill}>
                  <Text style={styles.hosePillText}>HOSE</Text>
                </View>
                <Text style={styles.marketLabel}>Vietnam Equities</Text>
              </View>
            ) : (
              <Brand compact={compactHeader} />
            )}
            <View style={styles.topActions}>
              <View style={[styles.feedStatus, live && styles.feedLive]}>
                <View style={[styles.feedDot, live && styles.liveDot]} />
                <Text accessibilityLiveRegion="polite" style={[styles.feedText, live && styles.liveText]}>
                  {statusText}
                </Text>
              </View>
              <TickerPicker selected={state.symbol} locked={benchmarkRunning} screen={screen} onSelect={selectTicker} />
            </View>
          </View>
          {screen === 'markets' && (
            <ScreenScroll key="markets">
              <MarketsScreen
                symbol={state.symbol}
                market={state.market}
                locked={benchmarkRunning}
                live={live}
                feedRate={state.feedRate}
                orderSummary={orderSummary}
                onSelect={selectTicker}
                onOrders={openOrdersScreen}
              />
            </ScreenScroll>
          )}
          {(screen === 'trade' || tradeOpened) && (
            <ScreenScroll key="trade" visible={screen === 'trade'}>
              <TradeScreen
                client={client}
                state={state}
                width={width}
                visible={screen === 'trade'}
                connectionLabel={connectionLabels[state.connection]}
              />
            </ScreenScroll>
          )}
          {screen === 'orders' && (
            <ScreenScroll key="orders">
              <OrdersScreen
                orders={state.orders}
                live={live}
                pending={state.pending}
                error={state.error}
                onCancel={client.cancelOrder}
                onTrade={openTradeScreen}
              />
            </ScreenScroll>
          )}
        </View>
      </View>
      {!desktop && (
        <SafeAreaView edges={['bottom']} style={styles.bottomBar}>
          <ScreenNavigation screen={screen} horizontal openOrders={orderSummary.open} onNavigate={navigate} />
        </SafeAreaView>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Workspace />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: colors.rail },
  layout: { flex: 1, flexDirection: 'row', minHeight: 0 },
  workspace: { flex: 1, minWidth: 0, backgroundColor: colors.canvas },
  sidebar: {
    width: 216,
    backgroundColor: colors.rail,
    borderRightWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 28,
  },
  brand: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandText: { flexShrink: 1 },
  brandName: { color: colors.ink, fontSize: 15, fontWeight: '800', letterSpacing: -0.4 },
  brandDark: { fontSize: 16 },
  brandCompact: { fontSize: 14 },
  brandSub: { color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.9, marginTop: 1 },
  navigation: { gap: 4 },
  navigationMobile: { flexDirection: 'row', gap: 6, paddingHorizontal: 10, paddingTop: 4, paddingBottom: 6 },
  navButton: {
    minHeight: 44,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  navButtonMobile: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 3,
    minHeight: 50,
    paddingHorizontal: 4,
    borderRadius: 10,
  },
  navSelected: { backgroundColor: '#131F33', borderWidth: 1, borderColor: colors.border },
  navSelectedMobile: { backgroundColor: '#131F33' },
  navAccent: {
    position: 'absolute',
    left: 0,
    top: 9,
    bottom: 9,
    width: 3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.green,
  },
  navAccentTop: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 2.5,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.green,
  },
  navIconWrap: { width: 22, alignItems: 'center', justifyContent: 'center' },
  mobileBadge: {
    position: 'absolute',
    top: -5,
    right: -8,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  navText: { color: colors.secondary, fontSize: 13, fontWeight: '700' },
  navLabelMobile: { fontSize: 11 },
  navTextSelected: { color: colors.ink },
  navCount: {
    marginLeft: 'auto',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    color: colors.green,
    backgroundColor: colors.greenTint,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    fontSize: 11,
    fontWeight: '800',
  },
  sidebarFooter: {
    marginTop: 'auto',
    padding: 12,
    gap: 4,
    borderRadius: 12,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
  },
  footerHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  paperDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.green },
  paperDotWarn: { backgroundColor: colors.amber },
  sidebarFooterTitle: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  sidebarFooterMeta: { color: colors.muted, fontSize: 11, fontWeight: '600', paddingLeft: 14 },
  topBar: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.rail,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  marketContext: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 4 },
  hosePill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    backgroundColor: colors.blueTint,
    borderWidth: 1,
    borderColor: colors.blueBorder,
  },
  hosePillText: { color: colors.blueDark, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  marketLabel: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  feedStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 20,
    backgroundColor: colors.amberTint,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    flexShrink: 1,
  },
  feedLive: { backgroundColor: colors.greenTint, borderColor: colors.greenBorder },
  feedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.amber },
  liveDot: { backgroundColor: colors.green },
  feedText: { color: colors.amber, fontSize: 11, fontWeight: '700', flexShrink: 1 },
  liveText: { color: colors.green },
  scroll: { flex: 1 },
  hidden: { display: 'none' },
  scrollInner: { flexGrow: 1 },
  content: {
    width: '100%',
    maxWidth: 1440,
    alignSelf: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 24,
  },
  bottomBar: { backgroundColor: colors.rail, borderTopWidth: 1, borderColor: colors.border },
  pressed: { opacity: 0.72 },
});
