import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import * as NativeSplash from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { PhotoShade } from '../components/PhotoShade';
import { themedStyles, useColors } from '../theme/theme';

const PHOTO = require('../../assets/images/splash-athlete.jpg');
const LOGO = require('../../assets/logo-mono.png');

const LOGO_RATIO = 840 / 558;
/** `imageWidth` of the native splash in app.json: the logo starts at that size in the middle of the screen. */
const NATIVE_LOGO_WIDTH = 180;
const LOGO_CENTRE = 0.775;

/** Long enough to take in the logo and tagline. */
const MIN_MS = 1500;
/** With a slow connection the app opens anyway, and signs in when the answer arrives. */
const MAX_MS = 6000;

interface SplashScreenProps {
  /** It is known whether someone is signed in. */
  ready: boolean;
  /** The splash starts to fade out. */
  onLeaving: () => void;
  onFinish: () => void;
}

export default function SplashScreen({ ready, onLeaving, onFinish }: SplashScreenProps) {
  const s = useStyles();
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const [drawn, setDrawn] = useState(false);
  const [minimumOver, setMinimumOver] = useState(false);
  const [waitedLongEnough, setWaitedLongEnough] = useState(false);

  const photo = useRef(new Animated.Value(0)).current;
  const zoom = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const tagline = useRef(new Animated.Value(0)).current;
  const screen = useRef(new Animated.Value(1)).current;
  const callbacks = useRef({ onLeaving, onFinish });
  callbacks.current = { onLeaving, onFinish };

  const showDrawn = useCallback(() => setDrawn(true), []);

  useEffect(() => {
    // Never wait for the logo image alone.
    const fallback = setTimeout(showDrawn, 800);
    const maximum = setTimeout(() => setWaitedLongEnough(true), MAX_MS);
    return () => {
      clearTimeout(fallback);
      clearTimeout(maximum);
    };
  }, [showDrawn]);

  useEffect(() => {
    if (!drawn) return;
    NativeSplash.hideAsync().catch(() => undefined);
    const easing = Easing.out(Easing.cubic);
    const entrance = Animated.parallel([
      Animated.timing(photo, { toValue: 1, duration: 600, easing, useNativeDriver: true }),
      Animated.timing(zoom, { toValue: 1, duration: 2200, easing, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 1, duration: 700, easing, useNativeDriver: true }),
      Animated.timing(tagline, { toValue: 1, duration: 450, delay: 450, easing, useNativeDriver: true }),
    ]);
    entrance.start();
    const minimum = setTimeout(() => setMinimumOver(true), MIN_MS);
    return () => {
      entrance.stop();
      clearTimeout(minimum);
    };
  }, [drawn, photo, rise, tagline, zoom]);

  const leaving = waitedLongEnough || (minimumOver && ready);
  useEffect(() => {
    if (!leaving) return;
    callbacks.current.onLeaving();
    Animated.timing(screen, { toValue: 0, duration: 320, useNativeDriver: true }).start(() => callbacks.current.onFinish());
  }, [leaving, screen]);

  const logoWidth = Math.min(width * 0.74, height * 0.375, 380);
  const logoHeight = logoWidth / LOGO_RATIO;

  return (
    <Animated.View style={[s.container, { opacity: screen }]} pointerEvents={leaving ? 'none' : 'auto'} testID="splash">
      <StatusBar style="light" />

      <Animated.View style={[s.photoFrame, { opacity: photo }]}>
        <Animated.Image
          source={PHOTO}
          style={[s.photo, { transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1.08, 1] }) }] }]}
          resizeMode="cover"
          accessible={false}
        />
        <PhotoShade color={colors.stage} stops={[[0, 0.55], [0.3, 0.2], [0.6, 0.25], [0.8, 0.8], [1, 1]]} />
      </Animated.View>

      <View style={s.centre} pointerEvents="none">
        <Animated.Image
          source={LOGO}
          onLoadEnd={showDrawn}
          style={{
            width: logoWidth,
            height: logoHeight,
            transform: [
              { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, height * (LOGO_CENTRE - 0.5)] }) },
              { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [NATIVE_LOGO_WIDTH / logoWidth, 1] }) },
            ],
          }}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="SportLK"
        />
      </View>

      <Animated.View style={[s.footer, { top: height * LOGO_CENTRE + logoHeight / 2 + 12, opacity: tagline }]}>
        <Animated.Text style={s.tagline} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
          ONE PLATFORM. EVERY SPORT.
        </Animated.Text>
        {minimumOver && !leaving && <ActivityIndicator style={s.waiting} size="small" color={colors.onStage} />}
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = themedStyles((c) => ({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: c.stage,
    overflow: 'hidden',
  },
  // Ends above the bottom edge and fades out there, which leaves the player clear of the logo.
  photoFrame: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '88%',
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  centre: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  tagline: {
    color: c.onStage,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 3,
    textAlign: 'center',
  },
  waiting: {
    marginTop: 12,
  },
}));
