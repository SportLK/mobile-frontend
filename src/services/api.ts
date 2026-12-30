import { apiRequest } from '../api';
import { session } from '../session';

/** Like `apiRequest`, signed in when there is a session and anonymous otherwise. */
export function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  return apiRequest<T>(endpoint, options, session.accessToken());
}
