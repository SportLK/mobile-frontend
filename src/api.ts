import { getApiBaseUrl } from './config';
import { session } from './session';

export { getApiBaseUrl, getWsBaseUrl } from './config';

export class ApiError extends Error {
  constructor(
    message: string,
    /** 0 when the request never reached the server. */
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function send(path: string, options: RequestInit, token?: string): Promise<Response> {
  const url = `${getApiBaseUrl()}${path}`;
  try {
    return await fetch(url, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError('Cannot reach SportLK. Check your connection and try again.', 0);
  }
}

/**
 * Pass the token from `useAuth()` to send the request as the signed-in user.
 * The newest token of the session is used, so a screen may hold an old one.
 */
export async function apiRequest<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const bearer = token ? session.accessToken() ?? token : undefined;
  let response = await send(path, options, bearer);
  if (response.status === 401 && bearer && !path.startsWith('/auth/')) {
    const renewed = await session.renew(bearer);
    if (renewed) response = await send(path, options, renewed);
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
    throw new ApiError(
      typeof message === 'string' && message ? message : 'Something went wrong. Please try again.',
      response.status,
    );
  }
  return body as T;
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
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
