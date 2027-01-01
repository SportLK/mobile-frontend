import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, ImageStyle, Platform, StyleSheet, TextStyle, useColorScheme, ViewStyle } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { storage } from '../utils/storage';
import { palettes, ThemeColors } from './palette';

export type ThemePreference = 'light' | 'dark' | 'system';
type Scheme = keyof typeof palettes;

export const THEME_KEY = 'sportlk_theme';

interface ThemeValue {
  scheme: Scheme;
  colors: ThemeColors;
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeValue>({
  scheme: 'light',
  colors: palettes.light,
  preference: 'system',
  setPreference: () => undefined,
});

const savedPreference = (): ThemePreference => {
  const saved = storage.getItemSync(THEME_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Read before the first render, so the app never opens in the wrong theme.
  const [preference, setPreference] = useState<ThemePreference>(savedPreference);
  const system = useColorScheme();
  const scheme: Scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const colors = palettes[scheme];

  useEffect(() => {
    if (Platform.OS === 'web') {
      // public/index.html sets these two before the app has loaded.
      document.documentElement.style.colorScheme = scheme;
      document.documentElement.style.backgroundColor = colors.background;
      document.body.style.backgroundColor = colors.background;
      return;
    }
    // The system draws alerts, keyboards and the area behind the app.
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [preference, scheme, colors]);

  const value = useMemo<ThemeValue>(() => ({
    scheme,
    colors,
    preference,
    setPreference: (next) => {
      setPreference(next);
      void storage.setItem(THEME_KEY, next);
    },
  }), [scheme, colors, preference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
export const useColors = () => useContext(ThemeContext).colors;

type Styles<T> = { [Name in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** `StyleSheet.create` for both themes: returns a hook that gives the styles for the one showing. */
export function themedStyles<T extends Styles<T> | Styles<any>>(make: (c: ThemeColors) => T & Styles<any>): () => T {
  const made: Partial<Record<Scheme, T>> = {};
  return function useThemedStyles() {
    const { scheme } = useTheme();
    return (made[scheme] ??= StyleSheet.create(make(palettes[scheme])) as T);
  };
}

/** Dark text on a light screen and the other way round. */
export function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}
