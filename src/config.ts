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

/**
 * A release always uses EXPO_PUBLIC_API_URL. In development the backend is
 * assumed to run next to Metro, unless a public HTTPS backend is configured.
 */
export function resolveApiBaseUrl({ configured, isDev, hostUri, webHostname, platform }: ApiUrlContext): string {
  const explicit = configured?.trim().replace(/\/+$/, '');
  if (!isDev) {
    if (!explicit) throw new Error('This build has no server address. Set EXPO_PUBLIC_API_URL when building the app.');
    return explicit;
  }
  if (explicit?.startsWith('https://')) return explicit;
  const metroHost = hostUri?.split(':')[0];
  if (metroHost) return `http://${metroHost}:3000/api/v1`;
  if (platform === 'web' && webHostname) return `http://${webHostname}:3000/api/v1`;
  return explicit || (platform === 'android' ? 'http://10.0.2.2:3000/api/v1' : 'http://localhost:3000/api/v1');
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
