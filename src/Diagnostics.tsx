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
  const phaseTone = starting || result?.phase === 'warmup' ? 'warn' : result?.phase === 'recording' || result?.phase === 'complete' ? 'live' : 'idle';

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
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={base.heading}>Performance benchmark</Text>
            <View
              style={[
                styles.phaseBadge,
                phaseTone === 'live' && styles.phaseLive,
                phaseTone === 'warn' && styles.phaseWarn,
              ]}
            >
              <Text
                style={[
                  styles.phaseText,
                  phaseTone === 'live' && styles.phaseTextLive,
                  phaseTone === 'warn' && styles.phaseTextWarn,
                ]}
              >
                {status}
              </Text>
            </View>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={!live && !running}
          accessibilityState={{ disabled: !live && !running }}
          onPress={running ? onStop : onStart}
          style={({ pressed }) => [
            styles.action,
            running && styles.stop,
            !live && !running && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.actionText, running && styles.stopText]}>
            {running ? 'Stop benchmark' : 'Run benchmark'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.profiles} accessibilityLabel="Feed rates">
        {RATES.map(option => {
          const selected = option === rate;
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityLabel={`${formatNumber(option)} events per second`}
              accessibilityState={{ selected, disabled: running }}
              disabled={running}
              onPress={() => onRate(option)}
              style={({ pressed }) => [styles.profile, selected && styles.active, pressed && styles.pressed]}
            >
              <Text style={[styles.profileText, base.numbers, selected && styles.activeText]}>
                {formatNumber(option)} / sec
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.metrics}>
        {metrics.map(([label, value]) => (
          <View key={label} style={styles.metric}>
            <Text style={base.eyebrow}>{label}</Text>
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
  head: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  intro: { flexShrink: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  phaseBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  phaseLive: { backgroundColor: colors.greenTint, borderColor: colors.greenBorder },
  phaseWarn: { backgroundColor: colors.amberTint, borderColor: colors.amberBorder },
  phaseText: { color: colors.secondary, fontSize: 11, fontWeight: '700' },
  phaseTextLive: { color: colors.green },
  phaseTextWarn: { color: colors.amber },
  action: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: colors.blue,
    justifyContent: 'center',
  },
  actionText: { fontSize: 12, color: '#FFFFFF', fontWeight: '800' },
  stop: { backgroundColor: colors.redTint, borderWidth: 1, borderColor: colors.redBorder },
  stopText: { color: colors.red },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.72 },
  profiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  profile: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  active: { backgroundColor: colors.blueTint, borderColor: colors.blueBorder },
  profileText: { fontWeight: '700', fontSize: 12, color: colors.secondary },
  activeText: { color: colors.blueDark },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: {
    flex: 1,
    minWidth: 144,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 9,
    gap: 4,
  },
  value: { color: colors.ink, fontWeight: '800', fontSize: 18 },
  endpoint: { color: colors.muted, fontSize: 11 },
});
