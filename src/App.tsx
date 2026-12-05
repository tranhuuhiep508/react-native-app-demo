import { memo, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import type { SymbolCode } from '../shared/protocol';
import { feedUrl } from './config';
import { TickerPicker } from './InstrumentDirectory';
import { useNavigation } from './navigation';
import type { Screen } from './navigation';
import { TradeScreen } from './TradeScreen';
import { TradingClient } from './trading-client';
import { colors } from './theme';
import { MarketsScreen, OrdersScreen } from './WorkspaceScreens';

const connectionLabels = {
  connecting: 'Connecting', loading: 'Syncing ticker', live: 'Simulation live',
  stale: 'Syncing ticker', reconnecting: 'Reconnecting',
};

const destinations = [
  { screen: 'markets', name: 'Markets', icon: '◫' },
  { screen: 'trade', name: 'Trade', icon: '⌁' },
  { screen: 'orders', name: 'Orders', icon: '≡' },
] as const;

function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <View style={styles.brand} accessibilityLabel="Market Lab">
      <View style={styles.brandMark}>
        {[8, 12, 10, 17].map(height => <View key={height} style={[styles.brandBar, { height }]} />)}
      </View>
      <Text style={[styles.brandName, dark && styles.brandDark]}>Market Lab</Text>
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
      {destinations.map(destination => {
        const selected = destination.screen === screen;
        return (
          <Pressable
            key={destination.screen}
            accessibilityRole="button"
            accessibilityLabel={destination.name}
            accessibilityState={{ selected }}
            {...(Platform.OS === 'web' ? { 'aria-current': selected ? 'page' : undefined } : {})}
            onPress={() => onNavigate(destination.screen)}
            style={({ pressed }) => [
              styles.navButton, horizontal && styles.navButtonMobile, selected && styles.navSelected, pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.navIcon, selected && styles.navTextSelected]}>{destination.icon}</Text>
            <Text style={[styles.navText, horizontal && styles.navLabelMobile, selected && styles.navTextSelected]}>{destination.name}</Text>
            {!horizontal && destination.screen === 'orders' && openOrders > 0 && (
              <Text style={styles.navCount}>{openOrders}</Text>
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
  const { screen, navigate } = useNavigation();
  const [tradeOpened, setTradeOpened] = useState(screen === 'trade');
  const live = state.connection === 'live';
  const benchmarkRunning = state.benchmarkStarting || (state.benchmark !== undefined && state.benchmark.phase !== 'complete');
  const openOrders = useMemo(() => state.orders.filter(order => order.status === 'open').length, [state.orders]);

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

  return (
    <SafeAreaView edges={['top', 'right', 'left']} style={styles.shell}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.layout}>
        {desktop && (
          <View style={styles.sidebar}>
            <Brand dark />
            <ScreenNavigation screen={screen} horizontal={false} openOrders={openOrders} onNavigate={navigate} />
            <View style={styles.sidebarFooter}>
              <View style={styles.paperDot} />
              <Text style={styles.sidebarFooterText}>Paper trading</Text>
            </View>
          </View>
        )}
        <View style={styles.workspace}>
          <View style={styles.topBar}>
            {desktop ? <Text style={styles.marketLabel}>Vietnam market</Text> : <Brand />}
            <View style={styles.topActions}>
              <View style={[styles.feedStatus, live && styles.feedLive]}>
                <View style={[styles.feedDot, live && styles.liveDot]} />
                <Text accessibilityLiveRegion="polite" style={[styles.feedText, live && styles.liveText]}>
                  {connectionLabels[state.connection]}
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
                openOrders={openOrders}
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
                mobile={width < 800}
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
          <ScreenNavigation screen={screen} horizontal openOrders={openOrders} onNavigate={navigate} />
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

const navy = '#13243b';
const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: colors.paper },
  layout: { flex: 1, flexDirection: 'row', minHeight: 0 },
  workspace: { flex: 1, minWidth: 0, backgroundColor: colors.canvas },
  sidebar: { width: 194, backgroundColor: navy, paddingHorizontal: 14, paddingTop: 19, paddingBottom: 18, gap: 33 },
  brand: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: {
    height: 31, width: 31, borderRadius: 8, backgroundColor: '#afdcc9', flexDirection: 'row',
    alignItems: 'flex-end', justifyContent: 'center', gap: 2, paddingBottom: 7,
  },
  brandBar: { width: 3, borderRadius: 2, backgroundColor: '#1f5247' },
  brandName: { color: colors.ink, fontSize: 16, fontWeight: '800', letterSpacing: -0.5, flexShrink: 1 },
  brandDark: { color: colors.paper, fontSize: 18 },
  navigation: { gap: 5 },
  navigationMobile: { flexDirection: 'row', gap: 6, paddingHorizontal: 10, paddingVertical: 6 },
  navButton: {
    minHeight: 46, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 11,
  },
  navButtonMobile: { flex: 1, flexDirection: 'column', justifyContent: 'center', gap: 1, minHeight: 48, paddingHorizontal: 3 },
  navSelected: { backgroundColor: '#263e55' },
  navIcon: { width: 20, textAlign: 'center', color: '#a1b3cb', fontSize: 19, lineHeight: 22 },
  navText: { color: '#c2d0e1', fontSize: 13, fontWeight: '700' },
  navLabelMobile: { fontSize: 11 },
  navTextSelected: { color: '#b7f1d7' },
  navCount: {
    marginLeft: 'auto', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
    color: '#b7f1d7', backgroundColor: '#315263', fontSize: 11, fontWeight: '800',
  },
  sidebarFooter: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10 },
  paperDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#b7f1d7' },
  sidebarFooterText: { color: '#c2d0e1', fontSize: 12, fontWeight: '700' },
  topBar: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 8, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: colors.paper,
    borderBottomWidth: 1, borderColor: colors.border,
  },
  marketLabel: { color: colors.ink, fontSize: 14, fontWeight: '800', marginLeft: 7 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  feedStatus: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 7,
    borderRadius: 30, backgroundColor: colors.amberTint, flexShrink: 1,
  },
  feedLive: { backgroundColor: colors.greenTint },
  feedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.amber },
  liveDot: { backgroundColor: colors.green },
  feedText: { color: colors.amber, fontSize: 10, fontWeight: '700', flexShrink: 1 },
  liveText: { color: colors.green },
  scroll: { flex: 1 },
  hidden: { display: 'none' },
  scrollInner: { flexGrow: 1 },
  content: { width: '100%', maxWidth: 1300, alignSelf: 'center', gap: 15, paddingHorizontal: 14, paddingTop: 19, paddingBottom: 22 },
  bottomBar: { backgroundColor: navy },
  pressed: { opacity: 0.7 },
});
