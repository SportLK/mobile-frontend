import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '../utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest, errorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { ChevronLeftIcon, ForwardIcon } from '../components/AppIcons';
import { ThemedStatusBar, themedStyles, useColors } from '../theme/theme';

const LOGO_IMAGE = require('../../assets/logo.jpeg');

interface AuthScreenProps {
  onBack?: () => void;
  initialMode?: 'login' | 'register';
}

export default function AuthScreen({ onBack, initialMode }: AuthScreenProps) {
  const s = useStyles();
  const colors = useColors();
  const { authMode, setAuthMode, submitAuth, authBusy } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  // Sync initial mode if provided
  useEffect(() => {
    if (initialMode && initialMode !== authMode) {
      setAuthMode(initialMode);
    }
  }, [initialMode]);

  const isRegister = authMode === 'register';

  async function handleForgotPassword() {
    const address = email.trim();
    if (!address.includes('@')) {
      Alert.alert('Enter Your Email', 'Type your email address above, then tap "Forgot password?" again.');
      return;
    }
    setResetBusy(true);
    try {
      await apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: address }) });
      Alert.alert(
        'Check Your Email',
        `If ${address} has a SportLK account, a link to choose a new password is on its way. It works for 30 minutes.`,
      );
    } catch (error) {
      Alert.alert('Link Not Sent', errorMessage(error, 'Could not request a reset link. Please try again.'));
    } finally {
      setResetBusy(false);
    }
  }

  async function handleSubmit() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      Alert.alert(
        'Password Too Short',
        'Your password must be at least 8 characters long.',
      );
      return;
    }
    if (isRegister && name.trim().length < 2) {
      Alert.alert('Name Required', 'Please enter your full name.');
      return;
    }

    try {
      await submitAuth(trimmedEmail, password, name.trim());
    } catch (error) {
      Alert.alert(
        'Authentication Failed',
        error instanceof Error
          ? error.message
          : 'Could not connect to the backend server. Check your connection.',
      );
    }
  }

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <ThemedStatusBar />

      <KeyboardAvoidingView
        style={s.frame}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={s.scrollView}
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Bar: Optional Back Button + Brand Pill */}
          <View style={s.topNav}>
            {onBack ? (
              <Pressable
                onPress={onBack}
                style={({ pressed }) => [s.backBtn, { flexDirection: 'row', alignItems: 'center', gap: 3 }, pressed && s.btnPressed]}
                hitSlop={12}
              >
                <ChevronLeftIcon size={16} color={colors.text} />
                <Text style={s.backBtnText}>Back</Text>
              </Pressable>
            ) : (
              <View style={s.backPlaceholder} />
            )}


          </View>

          {/* Compact Brand Header with Official Logo */}
          <View style={s.brandHeader}>
            <View style={s.brandMark}>
              <Image
                source={LOGO_IMAGE}
                style={s.brandLogoImg}
                resizeMode="contain"
              />
            </View>
            <View style={s.brandMeta}>
              <Text style={s.brandName}>
                Sport<Text style={s.brandGold}>LK</Text>
              </Text>
              <Text style={s.brandTag}>PERFORMANCE · UNITY · EXCELLENCE</Text>
            </View>
          </View>

          {/* Mode Switcher Tabs */}
          <View style={s.modeSwitcher}>
            <Pressable
              style={[s.modeTab, !isRegister && s.modeTabActive]}
              onPress={() => setAuthMode('login')}
            >
              <Text style={[s.modeTabText, !isRegister && s.modeTabTextActive]}>
                Sign In
              </Text>
            </Pressable>

            <Pressable
              style={[s.modeTab, isRegister && s.modeTabActive]}
              onPress={() => setAuthMode('register')}
            >
              <Text style={[s.modeTabText, isRegister && s.modeTabTextActive]}>
                Create Account
              </Text>
            </Pressable>
          </View>

          {/* Heading Text */}
          <View style={s.headingBlock}>
            <Text style={s.title}>
              {isRegister ? 'Join the community.' : 'Welcome back.'}
            </Text>
            <Text style={s.subtitle}>
              {isRegister
                ? 'Create a player profile to join teams, tournaments and communities.'
                : 'Sign in with your credentials to access your sports hub.'}
            </Text>
          </View>

          {/* Input Form */}
          <View style={s.form}>
            {isRegister && (
              <View style={s.fieldGroup}>
                <Text style={s.label}>FULL NAME</Text>
                <TextInput
                  style={s.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Kasun Fernando"
                  placeholderTextColor={colors.faint}
                  autoCapitalize="words"
                  autoCorrect={false}
                />
              </View>
            )}

            <View style={s.fieldGroup}>
              <Text style={s.label}>EMAIL ADDRESS</Text>
              <TextInput
                style={s.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.faint}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={s.fieldGroup}>
              <Text style={s.label}>PASSWORD</Text>
              <TextInput
                style={s.input}
                value={password}
                onChangeText={setPassword}
                placeholder="At least 8 characters"
                placeholderTextColor={colors.faint}
                secureTextEntry
                autoCapitalize="none"
              />
              {!isRegister && (
                <Pressable
                  onPress={handleForgotPassword}
                  disabled={resetBusy}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={s.forgot}
                >
                  <Text style={s.switchAction}>{resetBusy ? 'Sending link…' : 'Forgot password?'}</Text>
                </Pressable>
              )}
            </View>

            {/* Submit Button */}
            <Pressable
              style={({ pressed }) => [
                s.submitBtn,
                authBusy && s.submitBtnDisabled,
                pressed && s.submitBtnPressed,
              ]}
              testID="auth-submit"
              accessibilityRole="button"
              disabled={authBusy}
              onPress={handleSubmit}
            >
              {authBusy ? (
                <View style={s.busyRow}>
                  <ActivityIndicator color={colors.onStrong} size="small" />
                  <Text style={s.submitText}>
                    {isRegister ? 'Creating Account…' : 'Connecting…'}
                  </Text>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={s.submitText}>
                    {isRegister ? 'Create Account' : 'Sign In'}
                  </Text>
                  <ForwardIcon size={15} color={colors.onStrong} />
                </View>
              )}
            </Pressable>
          </View>

          {/* Toggle Switch Prompt */}
          <View style={s.switchRow}>
            <Text style={s.switchText}>
              {isRegister
                ? 'Already have an account?'
                : 'New to SportLK?'}
            </Text>
            <Pressable
              onPress={() => setAuthMode(isRegister ? 'login' : 'register')}
              hitSlop={8}
            >
              <Text style={s.switchAction}>
                {isRegister ? ' Sign in' : ' Create an account'}
              </Text>
            </Pressable>
          </View>

          {/* Terms & Privacy */}
          <Text style={s.legal}>
            By continuing, you agree to SportLK's{' '}
            <Text style={s.legalStrong}>Terms of Service</Text> and{' '}
            <Text style={s.legalStrong}>Privacy Policy</Text>.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = themedStyles((c) => ({
  safe: {
    flex: 1,
    backgroundColor: c.background,
    alignItems: 'center',
  },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 36,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: c.subtle,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: c.textSoft,
  },
  backPlaceholder: {
    width: 40,
  },
  networkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: c.successSoft,
    borderWidth: 1,
    borderColor: c.successLine,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  networkDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: c.primaryStrong,
  },
  networkText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: c.success,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  brandMark: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: c.card,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: c.line,
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  brandLogoImg: {
    width: '100%',
    height: '100%',
  },
  brandMeta: {
    justifyContent: 'center',
  },
  brandName: {
    color: c.text,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  brandGold: {
    color: c.gold,
  },
  brandTag: {
    color: c.faint,
    fontSize: 8,
    letterSpacing: 1.5,
    marginTop: 2,
    fontWeight: '800',
  },
  modeSwitcher: {
    flexDirection: 'row',
    backgroundColor: c.line,
    borderRadius: 12,
    padding: 3,
    marginBottom: 20,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10,
  },
  modeTabActive: {
    backgroundColor: c.card,
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: c.muted,
  },
  modeTabTextActive: {
    color: c.text,
    fontWeight: '800',
  },
  headingBlock: {
    marginBottom: 20,
  },
  title: {
    color: c.text,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: c.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  form: {
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    color: c.textSoft,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: c.lineStrong,
    borderRadius: 10,
    backgroundColor: c.card,
    paddingHorizontal: 14,
    fontSize: 14,
    color: c.text,
  },
  forgot: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
  },
  submitBtn: {
    height: 48,
    marginTop: 6,
    borderRadius: 10,
    backgroundColor: c.primaryStrong,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitBtnPressed: {
    backgroundColor: c.primaryStrong,
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitText: {
    color: c.onStrong,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    gap: 5,
  },
  switchText: {
    color: c.muted,
    fontSize: 13,
  },
  switchAction: {
    color: c.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  legal: {
    marginTop: 24,
    color: c.faint,
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 15,
  },
  legalStrong: {
    color: c.textSoft,
    fontWeight: '600',
  },
  btnPressed: {
    opacity: 0.7,
  },
}));
