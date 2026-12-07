import { StyleSheet } from 'react-native';
import type { SymbolCode } from '../shared/protocol';

export const colors = {
  canvas: '#080C14',
  rail: '#0B101B',
  paper: '#0F1623',
  surface: '#151E2E',
  surfaceHover: '#1B263B',
  input: '#141D2D',
  border: '#1E2B40',
  borderStrong: '#2B3D59',
  rule: '#162033',
  ink: '#F1F5FA',
  secondary: '#94A3B8',
  muted: '#64748B',
  blue: '#2563EB',
  blueBright: '#60A5FA',
  blueDark: '#93C5FD',
  blueTint: 'rgba(59, 130, 246, 0.15)',
  blueBorder: 'rgba(59, 130, 246, 0.36)',
  green: '#22D39A',
  greenSolid: '#10B981',
  greenInk: '#041A13',
  greenTint: 'rgba(16, 185, 129, 0.14)',
  greenDepth: 'rgba(16, 185, 129, 0.18)',
  greenBorder: 'rgba(16, 185, 129, 0.34)',
  red: '#FB5A73',
  redSolid: '#E11D48',
  redTint: 'rgba(244, 63, 94, 0.14)',
  redDepth: 'rgba(244, 63, 94, 0.18)',
  redBorder: 'rgba(244, 63, 94, 0.34)',
  amber: '#FBBF24',
  amberTint: 'rgba(245, 158, 11, 0.15)',
  amberBorder: 'rgba(245, 158, 11, 0.34)',
};

export const instruments: Record<SymbolCode, {
  name: string;
  sector: string;
  background: string;
  foreground: string;
  border: string;
}> = {
  FPT: { name: 'FPT Corporation', sector: 'Technology', background: 'rgba(59, 130, 246, 0.16)', foreground: '#60A5FA', border: 'rgba(59, 130, 246, 0.34)' },
  VCB: { name: 'Vietcombank', sector: 'Banking', background: 'rgba(16, 185, 129, 0.16)', foreground: '#34D399', border: 'rgba(16, 185, 129, 0.34)' },
  HPG: { name: 'Hoa Phat Group', sector: 'Steel', background: 'rgba(245, 158, 11, 0.16)', foreground: '#FBBF24', border: 'rgba(245, 158, 11, 0.34)' },
  ACB: { name: 'Asia Commercial Bank', sector: 'Banking', background: 'rgba(14, 165, 233, 0.16)', foreground: '#38BDF8', border: 'rgba(14, 165, 233, 0.34)' },
  DGC: { name: 'Duc Giang Chemicals Group', sector: 'Chemicals', background: 'rgba(20, 184, 166, 0.16)', foreground: '#2DD4BF', border: 'rgba(20, 184, 166, 0.34)' },
  MBB: { name: 'Military Bank', sector: 'Banking', background: 'rgba(139, 92, 246, 0.16)', foreground: '#A78BFA', border: 'rgba(139, 92, 246, 0.34)' },
  MWG: { name: 'Mobile World Investment', sector: 'Retail', background: 'rgba(249, 115, 22, 0.16)', foreground: '#FB923C', border: 'rgba(249, 115, 22, 0.34)' },
  SSI: { name: 'SSI Securities', sector: 'Brokerage', background: 'rgba(244, 63, 94, 0.16)', foreground: '#FB7185', border: 'rgba(244, 63, 94, 0.34)' },
  TCB: { name: 'Techcombank', sector: 'Banking', background: 'rgba(239, 68, 68, 0.16)', foreground: '#F87171', border: 'rgba(239, 68, 68, 0.34)' },
  VHM: { name: 'Vinhomes', sector: 'Real estate', background: 'rgba(234, 179, 8, 0.16)', foreground: '#FACC15', border: 'rgba(234, 179, 8, 0.34)' },
  VIC: { name: 'Vingroup', sector: 'Diversified', background: 'rgba(168, 85, 247, 0.16)', foreground: '#C084FC', border: 'rgba(168, 85, 247, 0.34)' },
  VNM: { name: 'Vinamilk', sector: 'Food & beverage', background: 'rgba(6, 182, 212, 0.16)', foreground: '#22D3EE', border: 'rgba(6, 182, 212, 0.34)' },
};

const numbers = new Intl.NumberFormat('en-US');
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

export const formatNumber = (value: number | undefined) => value === undefined ? '—' : numbers.format(value);
export const formatTime = (value: number) => clock.format(value);

export function formatCompact(value: number | undefined) {
  if (value === undefined) return '—';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return numbers.format(value);
}

export const base = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    minWidth: 0,
  },
  head: {
    minHeight: 48,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heading: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: '700', letterSpacing: -0.2 },
  eyebrow: { color: colors.muted, fontSize: 10, lineHeight: 14, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase' },
  label: { color: colors.muted, fontSize: 11, lineHeight: 16, fontWeight: '600' },
  detail: { color: colors.secondary, fontSize: 12, lineHeight: 17 },
  numbers: { fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  up: { color: colors.green },
  down: { color: colors.red },
});
