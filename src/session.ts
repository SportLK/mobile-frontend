import { getApiBaseUrl } from './config';
import { storage } from './utils/storage';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

let tokens: Tokens | null = null;
let refreshing: Promise<string | null> | null = null;
const endListeners = new Set<() => void>();

async function remember(next: Tokens) {
  tokens = next;
  await Promise.all([
    storage.setItem('access_token', next.accessToken),
    storage.setItem('refresh_token', next.refreshToken),
  ]);
}

async function forget() {
  tokens = null;
  await Promise.all([storage.deleteItem('access_token'), storage.deleteItem('refresh_token')]);
}

async function requestRefresh(current: Tokens): Promise<string | null> {
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    });
  } catch {
    throw new Error('Cannot reach SportLK. Check your connection and try again.');
  }
  // Signed out, or signed in again, while the request was running.
  if (tokens?.refreshToken !== current.refreshToken) return tokens?.accessToken ?? null;

  if (response.ok) {
    const next = (await response.json()) as Tokens;
    await remember({ accessToken: next.accessToken, refreshToken: next.refreshToken });
    return next.accessToken;
  }
  if (response.status === 401 || response.status === 403) {
    await forget();
    endListeners.forEach((listener) => listener());
    return null;
  }
  throw new Error('SportLK is temporarily unavailable. Please try again shortly.');
}

/** The signed-in session: the current tokens and how they are renewed. */
export const session = {
  async restore(): Promise<Tokens | null> {
    const [accessToken, refreshToken] = await Promise.all([
      storage.getItem('access_token'),
      storage.getItem('refresh_token'),
    ]);
    tokens = accessToken && refreshToken ? { accessToken, refreshToken } : null;
    return tokens;
  },

  start: remember,

  /** Forgets the session on this device. Does not notify `onEnded` listeners. */
  clear: forget,

  accessToken: () => tokens?.accessToken,

  /**
   * Swaps a rejected access token for a working one. Refresh tokens work once,
   * so requests rejected together share a single refresh. Resolves to null when
   * the session is over; throws, keeping the session, when the server cannot
   * be reached.
   */
  async renew(rejected: string): Promise<string | null> {
    if (!tokens) return null;
    if (tokens.accessToken !== rejected) return tokens.accessToken;
    const current = tokens;
    refreshing ??= requestRefresh(current).finally(() => {
      refreshing = null;
    });
    return refreshing;
  },

  onEnded(listener: () => void): () => void {
    endListeners.add(listener);
    return () => {
      endListeners.delete(listener);
    };
  },
};
