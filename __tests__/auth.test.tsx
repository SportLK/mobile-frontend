import React from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import AuthScreen from '../src/screens/AuthScreen';
import { session } from '../src/session';
import { apiRequest } from '../src/api';
import { fakeApi } from './support/fake-api';

const kasun = { id: 'u1', email: 'k@test.lk', displayName: 'Kasun', roles: ['player', 'organizer'], city: 'Galle' };

function Gate() {
  const { authenticated, userName, roles, workspace, signOut } = useAuth();
  if (!authenticated) return <AuthScreen />;
  return (
    <>
      <Text>{`${userName} | ${roles.join(',')} | ${workspace}`}</Text>
      <Pressable onPress={signOut}><Text>Leave</Text></Pressable>
    </>
  );
}
const open = () => render(<AuthProvider><Gate /></AuthProvider>);
const signedIn = 'Kasun | player,organizer | player';

beforeEach(async () => {
  await session.clear();
  await SecureStore.deleteItemAsync('profile');
});

test('signing in opens the app with the roles the server gave', async () => {
  const api = fakeApi({
    'POST /auth/login': () => ({ body: { accessToken: 'a', refreshToken: 'r', user: kasun } }),
    'POST /auth/logout': () => ({ body: {} }),
  });
  await open();
  await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'k@test.lk');
  await fireEvent.changeText(screen.getByPlaceholderText('At least 8 characters'), 'Password-1');
  await fireEvent.press(screen.getByTestId('auth-submit'));
  await screen.findByText(signedIn);
  expect(api.to('POST /auth/login')[0].body).toEqual({ email: 'k@test.lk', password: 'Password-1' });

  await fireEvent.press(screen.getByText('Leave'));
  await screen.findByPlaceholderText('you@example.com');
  expect(api.to('POST /auth/logout')[0].token).toBe('a');
  expect(await SecureStore.getItemAsync('access_token')).toBeNull();
  expect(await SecureStore.getItemAsync('profile')).toBeNull();
});

test('a wrong password shows the message and stays on the form', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  fakeApi({ 'POST /auth/login': () => ({ status: 401, body: { message: 'Invalid email or password' } }) });
  await open();
  await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'k@test.lk');
  await fireEvent.changeText(screen.getByPlaceholderText('At least 8 characters'), 'Password-2');
  await fireEvent.press(screen.getByTestId('auth-submit'));
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Authentication Failed', 'Invalid email or password', undefined, undefined));
  expect(screen.getByPlaceholderText('you@example.com')).toBeTruthy();
});

test('a forgotten password sends a reset link to the typed address', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  let available = false;
  const api = fakeApi({
    'POST /auth/forgot-password': () => (available ? { body: { message: 'ok' } } : { status: 503, body: { message: 'Not available right now' } }),
  });
  await open();
  await fireEvent.press(screen.getByText('Forgot password?'));
  expect(api.to('POST /auth/forgot-password')).toHaveLength(0);
  await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), ' k@test.lk ');
  await fireEvent.press(screen.getByText('Forgot password?'));
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Link Not Sent', 'Not available right now', undefined, undefined));
  available = true;
  await fireEvent.press(await screen.findByText('Forgot password?'));
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Check Your Email', expect.stringContaining('k@test.lk'), undefined, undefined));
  expect(api.to('POST /auth/forgot-password')[1].body).toEqual({ email: 'k@test.lk' });
});

test('starting without a connection keeps the user signed in', async () => {
  await session.start({ accessToken: 'a', refreshToken: 'r' });
  await SecureStore.setItemAsync('profile', JSON.stringify(kasun));
  fakeApi({ 'GET /users/me': () => 'offline' });
  await open();
  await screen.findByText(signedIn);
});

test('a session the server refuses returns to the sign-in form', async () => {
  await session.start({ accessToken: 'a', refreshToken: 'r' });
  let valid = true;
  fakeApi({
    'GET /users/me': () => (valid ? { body: kasun } : { status: 401 }),
    'POST /auth/refresh': () => ({ status: 401 }),
  });
  await open();
  await screen.findByText(signedIn);
  valid = false;
  await act(async () => { await apiRequest('/users/me', {}, 'a').catch(() => undefined); });
  await waitFor(() => expect(screen.getByPlaceholderText('you@example.com')).toBeTruthy());
});
