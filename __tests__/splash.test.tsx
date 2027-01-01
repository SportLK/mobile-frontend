import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import RootLayout from '../app/_layout';
import { session } from '../src/session';
import { fakeApi } from './support/fake-api';

jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return { Stack: () => <Text>Signed-in app</Text> };
});

// Without a device the real provider never learns the screen edges and draws nothing.
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

const kasun = { id: 'u1', email: 'k@test.lk', displayName: 'Kasun', roles: ['player'], city: 'Galle' };
// In small steps, so React can answer one timer before the next.
const wait = async (ms: number) => {
  for (let passed = 0; passed < ms; passed += 100) await act(async () => { await jest.advanceTimersByTimeAsync(100); });
};
const splash = () => screen.queryByTestId('splash', { includeHiddenElements: true });

beforeEach(async () => {
  await session.clear();
  await SecureStore.deleteItemAsync('profile');
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

test('a signed-out user sees the splash, then the login screen', async () => {
  fakeApi({});
  await render(<RootLayout />);
  expect(screen.getByLabelText('SportLK')).toBeTruthy();
  expect(screen.getByText('ONE PLATFORM. EVERY SPORT.', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByText('Welcome Back to SportLK')).toBeNull();
  await wait(3000);
  expect(splash()).toBeNull();
  expect(screen.getByText('Welcome Back to SportLK')).toBeTruthy();
});

test('a signed-in user goes from the splash straight to the app', async () => {
  await session.start({ accessToken: 'a', refreshToken: 'r' });
  await SecureStore.setItemAsync('profile', JSON.stringify(kasun));
  fakeApi({ 'GET /users/me': () => ({ body: kasun }) });
  await render(<RootLayout />);
  await wait(3000);
  expect(splash()).toBeNull();
  expect(screen.getByText('Signed-in app')).toBeTruthy();
  expect(screen.queryByText('Welcome Back to SportLK')).toBeNull();
});

test('the splash waits for the session check, so the login screen never flashes', async () => {
  await session.start({ accessToken: 'a', refreshToken: 'r' });
  fakeApi({ 'GET /users/me': () => ({ body: kasun }) });
  const answer = global.fetch;
  global.fetch = (async (...args: Parameters<typeof fetch>) => {
    await new Promise((done) => setTimeout(done, 4000));
    return answer(...args);
  }) as typeof fetch;
  await render(<RootLayout />);
  await wait(3500);
  expect(splash()).toBeTruthy();
  expect(screen.queryByText('Welcome Back to SportLK')).toBeNull();
  await wait(1500);
  expect(splash()).toBeNull();
  expect(screen.getByText('Signed-in app')).toBeTruthy();
});

test('a server that never answers does not hold the splash', async () => {
  await session.start({ accessToken: 'a', refreshToken: 'r' });
  fakeApi({});
  global.fetch = (() => new Promise(() => undefined)) as typeof fetch;
  await render(<RootLayout />);
  await wait(7000);
  expect(splash()).toBeNull();
  expect(screen.getByText('Welcome Back to SportLK')).toBeTruthy();
});
