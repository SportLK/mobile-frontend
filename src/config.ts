import { Platform } from 'react-native';
import Constants from 'expo-constants';

export interface ApiUrlContext {
  /** EXPO_PUBLIC_API_URL, fixed when the app is built. */
  configured?: string;
  isDev: boolean;
  /** Address of the Metro server, e.g. "192.168.1.5:8081" in Expo Go. */
  hostUri?: string;
  webHostname?: string;
  platform: string;
}

function isPrivateAddress(url: string): boolean {
  return /^https?:\/\/(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url);
}

/**
 * A release always uses EXPO_PUBLIC_API_URL. In development the backend is
 * assumed to run next to Metro, on the configured port, unless a public backend is configured.
 */
export function resolveApiBaseUrl({ configured, isDev, hostUri, webHostname, platform }: ApiUrlContext): string {
  const explicit = configured?.trim().replace(/\/+$/, '');
  if (!isDev) {
    if (!explicit) throw new Error('This build has no server address. Set EXPO_PUBLIC_API_URL when building the app.');
    return explicit;
  }
  if (explicit && !isPrivateAddress(explicit)) return explicit;
  const port = explicit?.match(/:(\d+)(?:\/|$)/)?.[1] ?? '3000';
  // A browser has no Metro address, but the page itself comes from that computer.
  const metroHost = hostUri?.split(':')[0] || (platform === 'web' ? webHostname : undefined);
  if (metroHost) return `http://${metroHost}:${port}/api/v1`;
  if (explicit) return explicit;
  return platform === 'android' ? 'http://10.0.2.2:3000/api/v1' : 'http://localhost:3000/api/v1';
}

export function getApiBaseUrl(): string {
  return resolveApiBaseUrl({
    configured: process.env.EXPO_PUBLIC_API_URL,
    isDev: __DEV__,
    hostUri: Constants.expoConfig?.hostUri,
    webHostname: Platform.OS === 'web' ? globalThis.location?.hostname : undefined,
    platform: Platform.OS,
  });
}

export function getWsBaseUrl(): string {
  return getApiBaseUrl().replace(/\/api\/v1\/?$/, '');
}
