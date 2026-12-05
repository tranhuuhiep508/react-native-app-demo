import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RATES } from '../shared/protocol';
import type { FeedRate } from '../shared/protocol';
import type { BenchmarkResult } from '../shared/benchmark';
import { base, colors, formatNumber } from './theme';

function milliseconds(value?: number) {
  return value === undefined ? '—' : `${value.toFixed(1)} ms`;
}

export function Diagnostics({ url, rate, result, starting, live, onRate, onStart, onStop }: {
  url: string;
  rate: FeedRate;
  result?: BenchmarkResult;
  starting: boolean;
  live: boolean;
  onRate: (rate: FeedRate) => void;
  onStart: () => void;
  onStop: () => void;
}) {
  const running = starting || (result !== undefined && result.phase !== 'complete');
  const status = starting ? 'Connecting to benchmark feed' : result?.phase === 'warmup' ? 'Warming up (10 seconds)' :
    result?.phase === 'recording' ? `Recording · ${Math.floor(result.elapsedMs / 1000)} / 60 sec` :
    result?.phase === 'complete' ? '60-second sample complete' : '10-second warm-up · 60-second sample';

  const metrics = [
    ['Target events/s', formatNumber(result?.rate ?? rate)],
    ['Received events/s', formatNumber(result?.receivedPerSecond)],
    ['Sequence gaps', formatNumber(result?.gaps)],
    ['Reconnects', formatNumber(result?.reconnects)],
    ['p95 JS frame interval', milliseconds(result?.frameP95)],
    ['p95 chart acknowledgement', milliseconds(result?.chartP95)],
  ];

  return (
    <View style={[base.card, styles.panel]}>
      <View style={styles.head}>
        <View style={styles.intro}>
          <Text accessibilityRole="header" style={base.heading}>Performance benchmark</Text>
          <Text style={base.detail}>{status}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={!live && !running}
          accessibilityState={{ disabled: !live && !running }}
          onPress={running ? onStop : onStart}
          style={[styles.action, running && styles.stop, !live && !running && styles.disabled]}
        >
          <Text style={[styles.actionText, running && styles.stopText]}>
            {running ? 'Stop benchmark' : 'Run benchmark'}
          </Text>
        </Pressable>
      </View>
      <View style={styles.profiles} accessibilityLabel="Feed rates">
        {RATES.map(option => (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={`${formatNumber(option)} events per second`}
            accessibilityState={{ selected: option === rate, disabled: running }}
            disabled={running}
            onPress={() => onRate(option)}
            style={[styles.profile, option === rate && styles.active]}
          >
            <Text style={[styles.profileText, option === rate && styles.activeText]}>{formatNumber(option)} / sec</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.metrics}>
        {metrics.map(([label, value]) => (
          <View key={label} style={styles.metric}>
            <Text style={base.label}>{label}</Text>
            <Text accessibilityLabel={`${label} ${value}`} style={[styles.value, base.numbers]}>{value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.endpoint} selectable>{url}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, gap: 13 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  intro: { flexShrink: 1 },
  action: { paddingHorizontal: 13, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.blue },
  actionText: { fontSize: 12, color: '#fff', fontWeight: '700' },
  stop: { backgroundColor: colors.blueTint },
  stopText: { color: colors.blueDark },
  disabled: { opacity: 0.5 },
  profiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  profile: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 7, borderWidth: 1, borderColor: colors.border },
  active: { backgroundColor: colors.blueTint, borderColor: '#d4e2ff' },
  profileText: { fontWeight: '700', fontSize: 12, color: colors.secondary },
  activeText: { color: colors.blueDark },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flex: 1, minWidth: 128, backgroundColor: colors.canvas, padding: 9, borderRadius: 7 },
  value: { color: colors.ink, fontWeight: '800', fontSize: 17 },
  endpoint: { color: colors.secondary, fontSize: 11 },
});
