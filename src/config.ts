import { Platform } from 'react-native';
import { DEFAULT_PORT } from '../shared/protocol';

export function feedUrl() {
  const native = Platform.OS !== 'web';
  if (native && process.env.EXPO_PUBLIC_NATIVE_WS_URL) return process.env.EXPO_PUBLIC_NATIVE_WS_URL;
  const configured = process.env.EXPO_PUBLIC_WS_URL;
  if (configured) return configured;
  const host = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
  if (native || typeof window === 'undefined') return `ws://${host}:${DEFAULT_PORT}/ws`;
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${window.location.hostname || host}:${DEFAULT_PORT}/ws`;
}
