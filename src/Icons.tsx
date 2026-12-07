import { StyleSheet, View } from 'react-native';
import { colors } from './theme';

type IconProps = {
  size?: number;
  color?: string;
};

export function BrandLogoMark({ compact = false }: { compact?: boolean }) {
  const box = compact ? 28 : 32;
  const barWidth = compact ? 2.5 : 3;
  const heights = compact ? [6, 10, 8, 14] : [7, 12, 9, 17];

  return (
    <View style={[styles.brandMark, { width: box, height: box, borderRadius: compact ? 8 : 9 }]}>
      {heights.map((height, index) => (
        <View
          key={index}
          style={{
            width: barWidth,
            height,
            borderRadius: 1.5,
            backgroundColor: index === heights.length - 1 ? colors.green : index === 1 ? '#5EEAD4' : colors.greenSolid,
          }}
        />
      ))}
    </View>
  );
}

export function MarketsIcon({ size = 18, color = colors.secondary }: IconProps) {
  const tile = Math.max(5, Math.round(size * 0.36));
  const gap = Math.max(2, Math.round(size * 0.14));

  return (
    <View style={[styles.center, { width: size, height: size, gap }]}>
      <View style={[styles.row, { gap }]}>
        <View style={{ width: tile, height: tile, borderRadius: 2, borderWidth: 1.6, borderColor: color }} />
        <View style={{ width: tile, height: tile, borderRadius: 2, backgroundColor: color }} />
      </View>
      <View style={[styles.row, { gap }]}>
        <View style={{ width: tile, height: tile, borderRadius: 2, backgroundColor: color, opacity: 0.75 }} />
        <View style={{ width: tile, height: tile, borderRadius: 2, borderWidth: 1.6, borderColor: color }} />
      </View>
    </View>
  );
}

export function TradeIcon({ size = 18, color = colors.secondary }: IconProps) {
  const candleWidth = Math.max(4, Math.round(size * 0.28));

  return (
    <View style={[styles.rowCenter, { width: size, height: size, gap: Math.max(3, Math.round(size * 0.16)) }]}>
      <View style={styles.candleCol}>
        <View style={{ width: 1.5, height: Math.round(size * 0.2), backgroundColor: color }} />
        <View style={{ width: candleWidth, height: Math.round(size * 0.44), borderRadius: 1.5, backgroundColor: color }} />
        <View style={{ width: 1.5, height: Math.round(size * 0.18), backgroundColor: color }} />
      </View>
      <View style={styles.candleCol}>
        <View style={{ width: 1.5, height: Math.round(size * 0.14), backgroundColor: color }} />
        <View style={{ width: candleWidth, height: Math.round(size * 0.5), borderRadius: 1.5, borderWidth: 1.6, borderColor: color }} />
        <View style={{ width: 1.5, height: Math.round(size * 0.22), backgroundColor: color }} />
      </View>
    </View>
  );
}

export function OrdersIcon({ size = 18, color = colors.secondary }: IconProps) {
  const rowWidth = Math.round(size * 0.84);
  const dot = Math.max(2, Math.round(size * 0.14));
  const barWidth = Math.max(6, rowWidth - dot - 3);

  return (
    <View style={[styles.center, { width: size, height: size, gap: Math.max(2.5, Math.round(size * 0.16)) }]}>
      {[1, 0.85, 0.65].map((scale, index) => (
        <View key={index} style={[styles.rowCenter, { width: rowWidth, gap: 3 }]}>
          <View style={{ width: dot, height: dot, borderRadius: dot, backgroundColor: color }} />
          <View style={{ width: Math.round(barWidth * scale), height: 1.8, borderRadius: 1, backgroundColor: color }} />
        </View>
      ))}
    </View>
  );
}

export function SearchIcon({ size = 16, color = colors.muted }: IconProps) {
  const ring = Math.round(size * 0.64);
  const handle = Math.max(4, Math.round(size * 0.34));

  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View style={{ width: ring, height: ring, borderRadius: ring, borderWidth: 1.7, borderColor: color, transform: [{ translateX: -1.5 }, { translateY: -1.5 }] }} />
      <View
        style={{
          position: 'absolute',
          width: handle,
          height: 1.8,
          borderRadius: 1,
          backgroundColor: color,
          bottom: Math.round(size * 0.16),
          right: Math.round(size * 0.1),
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function SlidersIcon({ size = 15, color = colors.blueBright }: IconProps) {
  const w = size;
  const knob = 4;

  return (
    <View style={[styles.center, { width: size, height: size, gap: 3 }]}>
      <View style={[styles.sliderTrack, { width: w }]}>
        <View style={[styles.sliderLine, { backgroundColor: color }]} />
        <View style={[styles.sliderKnob, { left: 2, width: knob, height: knob, backgroundColor: color }]} />
      </View>
      <View style={[styles.sliderTrack, { width: w }]}>
        <View style={[styles.sliderLine, { backgroundColor: color }]} />
        <View style={[styles.sliderKnob, { right: 2, width: knob, height: knob, backgroundColor: color }]} />
      </View>
      <View style={[styles.sliderTrack, { width: w }]}>
        <View style={[styles.sliderLine, { backgroundColor: color }]} />
        <View style={[styles.sliderKnob, { left: Math.round(w * 0.36), width: knob, height: knob, backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function ActivityIcon({ size = 15, color = colors.secondary }: IconProps) {
  const barW = 2.5;
  return (
    <View style={[styles.rowEnd, { width: size, height: size, gap: 2.5 }]}>
      <View style={{ width: barW, height: Math.round(size * 0.45), borderRadius: 1.5, backgroundColor: color }} />
      <View style={{ width: barW, height: Math.round(size * 0.85), borderRadius: 1.5, backgroundColor: color }} />
      <View style={{ width: barW, height: Math.round(size * 0.62), borderRadius: 1.5, backgroundColor: color }} />
    </View>
  );
}

export function ChevronIcon({ size = 12, color = colors.secondary, direction = 'down' }: IconProps & { direction?: 'down' | 'right' }) {
  const edge = Math.max(5, Math.round(size * 0.55));
  const rotate = direction === 'right' ? '-45deg' : '45deg';

  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: edge,
          height: edge,
          borderRightWidth: 1.7,
          borderBottomWidth: 1.7,
          borderColor: color,
          transform: [
            { translateY: direction === 'down' ? -1.5 : 0 },
            { translateX: direction === 'right' ? -1.5 : 0 },
            { rotate },
          ],
        }}
      />
    </View>
  );
}

export function CloseIcon({ size = 14, color = colors.secondary }: IconProps) {
  const len = Math.round(size * 0.86);
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View style={[styles.crossBar, { width: len, backgroundColor: color, transform: [{ rotate: '45deg' }] }]} />
      <View style={[styles.crossBar, { width: len, backgroundColor: color, transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

export function CheckIcon({ size = 14, color = colors.green }: IconProps) {
  const w = Math.max(4, Math.round(size * 0.36));
  const h = Math.max(7, Math.round(size * 0.68));
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: w,
          height: h,
          borderRightWidth: 2,
          borderBottomWidth: 2,
          borderColor: color,
          transform: [{ translateY: -1 }, { rotate: '40deg' }],
        }}
      />
    </View>
  );
}

export function ArrowUpRightIcon({ size = 14, color = colors.greenInk }: IconProps) {
  const head = Math.max(5, Math.round(size * 0.48));
  const shaft = Math.round(size * 0.85);
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          width: shaft,
          height: 1.8,
          borderRadius: 1,
          backgroundColor: color,
          transform: [{ rotate: '-45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 2,
          right: 2,
          width: head,
          height: head,
          borderTopWidth: 1.8,
          borderRightWidth: 1.8,
          borderColor: color,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  brandMark: {
    backgroundColor: '#0D2622',
    borderWidth: 1,
    borderColor: colors.greenBorder,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2.5,
    paddingBottom: 6,
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row' },
  rowCenter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  rowEnd: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  candleCol: { alignItems: 'center', justifyContent: 'center' },
  sliderTrack: { height: 4, justifyContent: 'center' },
  sliderLine: { height: 1.5, borderRadius: 1, opacity: 0.75 },
  sliderKnob: { position: 'absolute', borderRadius: 2 },
  crossBar: { position: 'absolute', height: 1.8, borderRadius: 1 },
});
