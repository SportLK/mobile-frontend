import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { AppearanceSetting } from '../src/components/AppearanceSetting';
import { palettes } from '../src/theme/palette';
import { THEME_KEY, ThemeProvider, themedStyles } from '../src/theme/theme';

let mockSystem: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockSystem }));

const useStyles = themedStyles((c) => ({ page: { backgroundColor: c.background } }));
const Page = () => <View testID="page" style={useStyles().page}><Text>Page</Text></View>;
const open = () => render(<ThemeProvider><Page /><AppearanceSetting /></ThemeProvider>);
const background = () => StyleSheet.flatten(screen.getByTestId('page').props.style).backgroundColor;

beforeEach(async () => {
  mockSystem = 'light';
  await SecureStore.deleteItemAsync(THEME_KEY);
});

test('follows the device until the user chooses, and then remembers the choice', async () => {
  mockSystem = 'dark';
  const first = await open();
  expect(background()).toBe(palettes.dark.background);
  expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();

  await fireEvent.press(screen.getByRole('radio', { name: 'Light' }));
  expect(background()).toBe(palettes.light.background);
  await waitFor(async () => expect(await SecureStore.getItemAsync(THEME_KEY)).toBe('light'));
  await first.unmount();

  await open();
  expect(background()).toBe(palettes.light.background);
  expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();

  await fireEvent.press(screen.getByRole('radio', { name: 'System' }));
  expect(background()).toBe(palettes.dark.background);
});

const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(['light', 'dark'] as const)('%s theme is readable', (name) => {
  const c = palettes[name];
  test.each([
    ['text', 'background'], ['text', 'card'], ['text', 'subtle'], ['textSoft', 'card'], ['muted', 'card'], ['faint', 'card'], ['faint', 'background'],
    ['onStrong', 'strong'], ['onLime', 'lime'], ['onStrong', 'dangerSolid'], ['success', 'successSoft'],
    ['danger', 'dangerSoft'], ['danger', 'card'], ['warning', 'warningSoft'], ['info', 'infoSoft'], ['purple', 'purpleSoft'],
    ['ink', 'page'], ['ink', 'field'], ['onInk', 'ink'], ['inkMuted', 'page'], ['inkMuted', 'field'], ['danger', 'page'],
    ['onStage', 'stage'], ['onStageMuted', 'stage'],
    ['gold', 'goldSoft'], ['olive', 'oliveSoft'], ['slate', 'slateSoft'],
  ] as const)('%s on %s', (text, surface) => {
    expect(contrast(c[text], c[surface])).toBeGreaterThanOrEqual(4.5);
  });
});
