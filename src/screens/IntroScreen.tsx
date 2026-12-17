import React from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '../constants/colors';
import { ForwardIcon } from '../components/AppIcons';

interface IntroScreenProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}

const SPORTS_BG_IMAGE = require('../../assets/images/onboarding-sports.jpg');
const LOGO_IMAGE = require('../../assets/logo.jpeg');

export default function IntroScreen({ onGetStarted, onSignIn }: IntroScreenProps) {
  const { width, height } = useWindowDimensions();
  const isCompactHeight = height < 680;
  const isNarrow = width < 380;

  return (
    <View style={s.root}>
      <StatusBar style="light" />

      {/* Full-Screen Blurred Real Sports Arena Photography */}
      <Image
        source={SPORTS_BG_IMAGE}
        style={s.bgImage}
        resizeMode="cover"
        blurRadius={Platform.select({ ios: 6, android: 4, default: 5 })}
      />

      {/* Moody Dark Atmospheric Overlays */}

      <View style={s.scrimBottom} pointerEvents="none" />

      <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
        <ScrollView
          style={s.scroll}
          contentContainerStyle={[
            s.scrollContent,
            isCompactHeight && s.scrollContentCompact,
          ]}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={s.container}>
            {/* Top Brand Identity */}
            <View style={s.topSection}>
              <View style={s.brandRow}>
                <View style={s.brandMark}>
                  <Image
                    source={LOGO_IMAGE}
                    style={s.brandLogoImg}
                    resizeMode="contain"
                  />
                </View>
                <View>
                  <Text style={s.brandTitle}>
                    Sport<Text style={s.brandGold}>LK</Text>
                  </Text>
                  <Text style={s.brandTag}>PERFORMANCE · UNITY · EXCELLENCE</Text>
                </View>
              </View>
            </View>

            {/* Simple Centered Words */}
            <View style={s.centerSection}>
              <Text
                style={[
                  s.centerTitle,
                  isNarrow && s.centerTitleNarrow,
                  isCompactHeight && s.centerTitleCompact,
                ]}
              >
                Your Game.{'\n'}
                <Text style={s.centerTitleAccent}>Your People.</Text>
              </Text>
              <Text style={s.centerSubtitle}>
                Tournaments, squads, venues & live scores in one place.
              </Text>
            </View>

            {/* Primary Actions */}
            <View style={s.bottomSection}>
              <View style={s.actionsWrapper}>
                <Pressable
                  onPress={onGetStarted}
                  style={({ pressed }) => [
                    s.getStartedBtn,
                    pressed && s.getStartedBtnPressed,
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <Text style={s.getStartedText}>Get Started</Text>
                    <ForwardIcon size={17} color="#111827" />
                  </View>
                </Pressable>

                <Pressable
                  onPress={onSignIn}
                  style={({ pressed }) => [s.secondaryBtn, pressed && s.btnPressed]}
                  hitSlop={10}
                >
                  <Text style={s.secondaryText}>
                    Already have an account?{' '}
                    <Text style={s.secondaryTextBold}>Sign In</Text>
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#071316',
    position: 'relative',
    overflow: 'hidden',
  },
  bgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    transform: [{ scale: 1.06 }],
  },
  scrimBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '100%',
    backgroundColor: 'rgba(5, 11, 16, 0.72)',
  },
  safe: {
    flex: 1,
    zIndex: 10,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 14 : 24,
  },
  scrollContentCompact: {
    paddingTop: 10,
    paddingBottom: 16,
  },
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    justifyContent: 'space-between',
  },
  topSection: {
    paddingTop: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  brandMark: {
    width: 44,
    height: 44,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  brandLogoImg: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  brandGold: {
    color: COLORS.gold,
  },
  brandTag: {
    color: '#D1D5DB',
    fontSize: 7.5,
    letterSpacing: 1.5,
    marginTop: 2,
    fontWeight: '800',
  },
  centerSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  centerTitle: {
    color: '#FFFDF6',
    fontSize: 44,
    fontWeight: '900',
    fontStyle: 'italic',
    lineHeight: 50,
    letterSpacing: -1,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 16,
  },
  centerTitleNarrow: {
    fontSize: 38,
    lineHeight: 44,
  },
  centerTitleCompact: {
    fontSize: 34,
    lineHeight: 40,
  },
  centerTitleAccent: {
    color: '#10B981',
  },
  centerSubtitle: {
    marginTop: 12,
    color: '#E2E8F0',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    textAlign: 'center',
    maxWidth: 300,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  bottomSection: {
    paddingTop: 12,
  },
  actionsWrapper: {
    gap: 11,
  },
  getStartedBtn: {
    backgroundColor: '#059669',
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.38,
    shadowRadius: 12,
    elevation: 4,
  },
  getStartedBtnPressed: {
    backgroundColor: '#047857',
    transform: [{ scale: 0.99 }],
  },
  getStartedText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  secondaryText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '500',
  },
  secondaryTextBold: {
    color: COLORS.gold,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  btnPressed: {
    opacity: 0.75,
  },
});
