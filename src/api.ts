import { Platform } from 'react-native';
import Constants from 'expo-constants';

declare const process: { env: Record<string, string | undefined> };

export function getApiBaseUrl(): string {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  const configuredHost = configuredUrl ? new URL(configuredUrl).hostname : '';
  const isPrivateHost =
    configuredHost === 'localhost' ||
    configuredHost === '127.0.0.1' ||
    configuredHost === '::1' ||
    /^10\./.test(configuredHost) ||
    /^192\.168\./.test(configuredHost) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(configuredHost);

  // Public URLs are used for preview and production. In local development,
  // prefer Metro's current machine address when the configured URL is private.
  if (configuredUrl && !isPrivateHost) {
    return configuredUrl.replace(/\/+$/, '');
  }

  // Auto-detect host machine IP when running via Expo Go on physical device or simulator
  const debuggerHost = Constants.expoConfig?.hostUri;
  const hostAddress = debuggerHost ? debuggerHost.split(':')[0] : null;

  if (hostAddress) {
    return `http://${hostAddress}:3000/api/v1`;
  }

  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, '');
  }

  if (Platform.OS === 'web' && typeof globalThis !== 'undefined' && (globalThis as any).location?.hostname) {
    return `http://${(globalThis as any).location.hostname}:3000/api/v1`;
  }

  return Platform.OS === 'android'
    ? 'http://10.0.2.2:3000/api/v1'
    : 'http://localhost:3000/api/v1';
}

export function getWsBaseUrl(): string {
  return getApiBaseUrl().replace(/\/api\/v1\/?$/, '');
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof body.message === 'string'
        ? body.message
        : Array.isArray(body.message)
        ? body.message.join(', ')
        : 'Something went wrong. Please try again.';
    throw new Error(message);
  }
  return body as T;
}

export type AuthResponse = {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    displayName?: string;
    fullName?: string;
    roles: ('player' | 'team_manager' | 'organizer' | 'admin')[];
    sports?: string[];
    city?: string | null;
    bio?: string | null;
  };
};
