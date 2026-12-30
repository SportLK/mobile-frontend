import * as SecureStore from 'expo-secure-store';
import { apiRequest } from '../src/api';
import { apiFetch } from '../src/services/api';
import { session } from '../src/session';
import { fakeApi } from './support/fake-api';

const stored = (key: string) => SecureStore.getItemAsync(key);

/** An API that only accepts the access token "new". */
const protectedRoute = ({ token }: { token?: string }) =>
  token === 'new' ? { body: { ok: true } } : { status: 401, body: { message: 'Unauthorized' } };

beforeEach(() => session.start({ accessToken: 'old', refreshToken: 'r1' }));

test('an expired token is renewed once for requests that fail together', async () => {
  const api = fakeApi({
    'GET /a': protectedRoute,
    'GET /b': protectedRoute,
    'POST /auth/refresh': () => ({ body: { accessToken: 'new', refreshToken: 'r2' } }),
  });
  await expect(Promise.all([apiRequest('/a', {}, 'old'), apiFetch('/b')])).resolves.toEqual([{ ok: true }, { ok: true }]);
  expect(api.to('POST /auth/refresh').map((c) => c.body)).toEqual([{ refreshToken: 'r1' }]);
  expect(await stored('refresh_token')).toBe('r2');
});

test('a screen holding an old token still sends the newest one', async () => {
  await session.start({ accessToken: 'new', refreshToken: 'r2' });
  const api = fakeApi({ 'GET /a': protectedRoute });
  await apiRequest('/a', {}, 'old');
  expect(api.calls).toHaveLength(1);
});

test('a refused refresh ends the session', async () => {
  const ended = jest.fn();
  const stop = session.onEnded(ended);
  fakeApi({ 'GET /a': protectedRoute, 'POST /auth/refresh': () => ({ status: 401 }) });
  await expect(apiRequest('/a', {}, 'old')).rejects.toMatchObject({ status: 401 });
  expect(ended).toHaveBeenCalledTimes(1);
  expect(await stored('access_token')).toBeNull();
  stop();
});

test.each([['offline' as const], [{ status: 503 }]])('a refresh that cannot be answered (%j) keeps the session', async (reply) => {
  const ended = jest.fn();
  const stop = session.onEnded(ended);
  fakeApi({ 'GET /a': protectedRoute, 'POST /auth/refresh': () => reply });
  await expect(apiRequest('/a', {}, 'old')).rejects.toThrow();
  expect(ended).not.toHaveBeenCalled();
  expect(await stored('refresh_token')).toBe('r1');
  stop();
});

test('signing out during a refresh does not sign back in', async () => {
  let answer: (reply: { body: unknown }) => void = () => undefined;
  const api = fakeApi({
    'GET /a': protectedRoute,
    'POST /auth/refresh': () => new Promise((resolve) => { answer = resolve; }),
  });
  const request = apiRequest('/a', {}, 'old').catch((error) => error);
  while (!api.to('POST /auth/refresh').length) await new Promise((r) => setTimeout(r, 1));
  await session.clear();
  answer({ body: { accessToken: 'new', refreshToken: 'r2' } });
  expect(await request).toMatchObject({ status: 401 });
  expect(session.accessToken()).toBeUndefined();
  expect(await stored('access_token')).toBeNull();
});

test('a wrong password is reported and never triggers a refresh', async () => {
  const api = fakeApi({ 'POST /auth/login': () => ({ status: 401, body: { message: 'Invalid email or password' } }) });
  await expect(apiRequest('/auth/login', { method: 'POST', body: '{}' })).rejects.toThrow('Invalid email or password');
  expect(api.calls).toHaveLength(1);
});

test('validation messages are joined and network failures are readable', async () => {
  fakeApi({ 'GET /bad': () => ({ status: 400, body: { message: ['a is required', 'b is required'] } }), 'GET /off': () => 'offline' });
  await expect(apiRequest('/bad')).rejects.toThrow('a is required, b is required');
  await expect(apiRequest('/off')).rejects.toMatchObject({ status: 0, message: expect.stringContaining('Cannot reach SportLK') });
});
