import React, { useState } from 'react';
import { Stack } from 'expo-router';
import * as NativeSplash from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { ThemeProvider, useColors } from '../src/theme/theme';
import SplashScreen from '../src/screens/SplashScreen';
import AuthScreen from '../src/screens/AuthScreen';

// The native splash stays until SplashScreen has drawn the same logo in the same place.
void NativeSplash.preventAutoHideAsync().catch(() => undefined);

/**
 * Root layout — wraps everything in AuthProvider and manages the
 * user journey:
 * 1. SplashScreen (logo over a sports photo while the saved session is checked)
 * 2. AuthScreen (Login / Register form under a sports photo)
 * 3. MainApp (Authenticated user dashboard)
 */
export default function RootLayout() {
  return (
    <ThemeProvider>
      <SafeAreaProvider>
        <AuthProvider>
          <AuthGate />
        </AuthProvider>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

function AuthGate() {
  const { restoring } = useAuth();
  const [splash, setSplash] = useState<'showing' | 'leaving' | 'gone'>('showing');

  // The next screen is mounted under the splash as it fades, so nothing blank shows in between.
  return (
    <>
      {splash !== 'showing' && <AppGate />}
      {splash !== 'gone' && (
        <SplashScreen
          ready={!restoring}
          onLeaving={() => setSplash('leaving')}
          onFinish={() => setSplash('gone')}
        />
      )}
    </>
  );
}

function AppGate() {
  const { authenticated } = useAuth();
  const colors = useColors();

  if (!authenticated) return <AuthScreen />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
