import { StyleSheet } from 'react-native';
import type { SymbolCode } from '../shared/protocol';

export const colors = {
  canvas: '#f3f5f9',
  paper: '#ffffff',
  border: '#e2e8f1',
  rule: '#edf1f6',
  ink: '#14243b',
  secondary: '#53647b',
  muted: '#66768b',
  blue: '#1e5ede',
  blueDark: '#174bb3',
  blueTint: '#edf3ff',
  green: '#08795a',
  greenTint: '#e8f6ef',
  red: '#b82e45',
  redTint: '#fceef1',
  amber: '#8a5914',
  amberTint: '#fff4de',
};

export const instruments: Record<SymbolCode, { name: string; sector: string; background: string; foreground: string }> = {
  FPT: { name: 'FPT Corporation', sector: 'Technology', background: '#eaf0ff', foreground: '#2858ba' },
  VCB: { name: 'Vietcombank', sector: 'Banking', background: '#e5f5ee', foreground: '#127858' },
  HPG: { name: 'Hoa Phat Group', sector: 'Steel', background: '#fff0dc', foreground: '#9b5918' },
  ACB: { name: 'Asia Commercial Bank', sector: 'Banking', background: '#eaf0ff', foreground: '#2858ba' },
  DGC: { name: 'Duc Giang Chemicals Group', sector: 'Chemicals', background: '#e5f5ee', foreground: '#127858' },
  MBB: { name: 'Military Bank', sector: 'Banking', background: '#eae9ff', foreground: '#4b43a2' },
  MWG: { name: 'Mobile World Investment', sector: 'Retail', background: '#fff0dc', foreground: '#9b5918' },
  SSI: { name: 'SSI Securities', sector: 'Brokerage', background: '#fceef1', foreground: '#a8324c' },
  TCB: { name: 'Techcombank', sector: 'Banking', background: '#fceef1', foreground: '#a8324c' },
  VHM: { name: 'Vinhomes', sector: 'Real estate', background: '#fff0dc', foreground: '#9b5918' },
  VIC: { name: 'Vingroup', sector: 'Diversified', background: '#eae9ff', foreground: '#4b43a2' },
  VNM: { name: 'Vinamilk', sector: 'Food & beverage', background: '#eaf0ff', foreground: '#2858ba' },
};

const numbers = new Intl.NumberFormat('en-US');
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

export const formatNumber = (value: number | undefined) => value === undefined ? '—' : numbers.format(value);
export const formatTime = (value: number) => clock.format(value);

export const base = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 15,
    minWidth: 0,
  },
  head: {
    minHeight: 59,
    paddingHorizontal: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heading: { color: colors.ink, fontSize: 15, lineHeight: 21, fontWeight: '700' },
  label: { color: colors.muted, fontSize: 11, lineHeight: 17, fontWeight: '600' },
  detail: { color: colors.secondary, fontSize: 12, lineHeight: 18 },
  numbers: { fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  up: { color: colors.green },
  down: { color: colors.red },
});
