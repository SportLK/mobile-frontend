import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  TextInputInstance,
  TextInputProps,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Alert } from '../utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest, errorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { ChevronLeftIcon, EyeIcon, EyeOffIcon, InfoIcon } from '../components/AppIcons';
import { PhotoShade } from '../components/PhotoShade';
import { themedStyles, useColors } from '../theme/theme';

const PHOTO = require('../../assets/images/login-runners.jpg');
const LOGO = require('../../assets/logo-mono.png');

/** Photo height while typing, which leaves the whole form above the keyboard. */
const TYPING_PHOTO_HEIGHT = 128;

interface AuthScreenProps {
  onBack?: () => void;
  initialMode?: 'login' | 'register';
}

type FieldName = 'name' | 'email' | 'password';
type FieldErrors = Partial<Record<FieldName, string>>;

export default function AuthScreen({ onBack, initialMode }: AuthScreenProps) {
  const s = useStyles();
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const { authMode, setAuthMode, submitAuth, authBusy } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const nameInput = useRef<TextInputInstance>(null);
  const emailInput = useRef<TextInputInstance>(null);
  const passwordInput = useRef<TextInputInstance>(null);
  const form = useRef<ScrollViewInstance>(null);

  // Sync initial mode if provided
  useEffect(() => {
    if (initialMode && initialMode !== authMode) {
      setAuthMode(initialMode);
    }
  }, [initialMode]);

  const isRegister = authMode === 'register';
  const { typing, entrance } = useMotion();
  // The longest heading stays on one line on narrow phones.
  const titleSize = Math.min(27, (width - 48) / 12.6);
  const photoHeight = Math.min(Math.max(height * 0.4, 220), 400);

  function change(field: FieldName, value: string) {
    ({ name: setName, email: setEmail, password: setPassword })[field](value);
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFailure('');
  }

  function switchMode() {
    setErrors({});
    setFailure('');
    setShowPassword(false);
    setAuthMode(isRegister ? 'login' : 'register');
    form.current?.scrollTo({ y: 0, animated: false });
  }

  async function handleForgotPassword() {
    const address = email.trim();
    if (!address.includes('@')) {
      setErrors({ email: 'Type your email address here, then tap "Forgot password?" again.' });
      emailInput.current?.focus();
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
    if (authBusy) return;
    const trimmedEmail = email.trim();
    const found: FieldErrors = {};
    if (isRegister && name.trim().length < 2) found.name = 'Please enter your full name.';
    if (!trimmedEmail.includes('@')) found.email = 'Please enter a valid email address.';
    if (password.length < 8) found.password = 'Your password must be at least 8 characters long.';
    setErrors(found);
    setFailure('');
    if (found.name || found.email || found.password) {
      (found.name ? nameInput : found.email ? emailInput : passwordInput).current?.focus();
      return;
    }

    Keyboard.dismiss();
    try {
      await submitAuth(trimmedEmail, password, name.trim());
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'Could not connect to the backend server. Check your connection.';
      setFailure(message);
      Alert.alert('Authentication Failed', message);
    }
  }

  return (
    <View style={s.screen}>
      <StatusBar style="light" />

      {/* Photo with the brand and heading */}
      <Animated.View
        testID="auth-photo"
        style={[s.header, { height: typing.interpolate({ inputRange: [0, 1], outputRange: [photoHeight, TYPING_PHOTO_HEIGHT] }) }]}
      >
        <Animated.Image source={PHOTO} style={[s.photo, { opacity: entrance }]} resizeMode="cover" accessible={false} />
        <PhotoShade color={colors.stage} stops={[[0, 0.35], [0.35, 0.1], [0.65, 0.5], [1, 0.9]]} />

        <SafeAreaView style={s.headerContent} edges={['top', 'left', 'right']}>
          <View style={s.headerRow}>
            {onBack ? (
              <Pressable
                onPress={onBack}
                style={({ pressed }) => [s.back, pressed && s.pressed]}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Back"
              >
                <ChevronLeftIcon size={22} color={colors.onStage} />
              </Pressable>
            ) : (
              <View />
            )}
            <Image source={LOGO} style={s.logo} resizeMode="contain" accessibilityRole="image" accessibilityLabel="SportLK" />
          </View>

          <Animated.View style={[s.heading, { opacity: typing.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
            <Text style={[s.title, { fontSize: titleSize }]} accessibilityRole="header" maxFontSizeMultiplier={1.2}>
              {isRegister ? 'Join SportLK' : 'Welcome Back to SportLK'}
            </Text>
            <Text style={s.subtitle} maxFontSizeMultiplier={1.2}>
              {isRegister ? 'Create a player profile to get in the game.' : 'Connect. Compete. Achieve.'}
            </Text>
          </Animated.View>
        </SafeAreaView>
      </Animated.View>

      {/* Form */}
      <KeyboardAvoidingView style={s.flex} behavior="padding">
        <ScrollView
          ref={form}
          style={s.flex}
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[s.form, {
              opacity: entrance,
              transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
            }]}
          >
            {isRegister && (
              <Field
                ref={nameInput}
                label="Full name"
                error={errors.name}
                value={name}
                onChangeText={(value) => change('name', value)}
                placeholder="e.g. Kasun Fernando"
                autoCapitalize="words"
                autoCorrect={false}
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => emailInput.current?.focus()}
              />
            )}

            <Field
              ref={emailInput}
              label="Email"
              error={errors.email}
              value={email}
              onChangeText={(value) => change('email', value)}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordInput.current?.focus()}
            />

            <View>
              <Field
                ref={passwordInput}
                label="Password"
                error={errors.password}
                value={password}
                onChangeText={(value) => change('password', value)}
                placeholder="At least 8 characters"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                textContentType={isRegister ? 'newPassword' : 'password'}
                returnKeyType="go"
                onSubmitEditing={handleSubmit}
                trailing={(
                  <Pressable
                    onPress={() => setShowPassword((shown) => !shown)}
                    style={s.eye}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOffIcon color={colors.inkMuted} /> : <EyeIcon color={colors.inkMuted} />}
                  </Pressable>
                )}
              />
              {!isRegister && (
                <Pressable
                  onPress={handleForgotPassword}
                  disabled={resetBusy}
                  hitSlop={6}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.forgot, pressed && s.pressed]}
                >
                  <Text style={s.link}>{resetBusy ? 'Sending link…' : 'Forgot password?'}</Text>
                </Pressable>
              )}
            </View>

            {!!failure && (
              <View style={s.failure} accessibilityRole="alert" accessibilityLiveRegion="polite">
                <InfoIcon size={18} color={colors.danger} />
                <Text style={s.failureText}>{failure}</Text>
              </View>
            )}

            <Pressable
              style={({ pressed }) => [s.submit, (authBusy || pressed) && s.submitDim]}
              testID="auth-submit"
              accessibilityRole="button"
              accessibilityState={{ disabled: authBusy, busy: authBusy }}
              disabled={authBusy}
              onPress={handleSubmit}
            >
              {authBusy && <ActivityIndicator color={colors.onInk} size="small" />}
              <Text style={s.submitText}>
                {isRegister
                  ? (authBusy ? 'Creating account…' : 'Create Account')
                  : (authBusy ? 'Logging in…' : 'Login')}
              </Text>
            </Pressable>

            <View style={s.switchRow}>
              <Text style={s.switchText}>{isRegister ? 'Already have an account?' : 'New to SportLK?'}</Text>
              <Pressable
                onPress={switchMode}
                disabled={authBusy}
                hitSlop={10}
                accessibilityRole="button"
                style={({ pressed }) => pressed && s.pressed}
              >
                <Text style={s.link}>{isRegister ? 'Login' : 'Create an account'}</Text>
              </Pressable>
            </View>

            <Text style={s.legal}>
              By continuing, you agree to SportLK's{' '}
              <Text style={s.legalStrong}>Terms of Service</Text> and{' '}
              <Text style={s.legalStrong}>Privacy Policy</Text>.
            </Text>
            <SafeAreaView edges={['bottom']} />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** `entrance` runs once as the screen opens; `typing` goes to 1 while the keyboard is up. */
function useMotion() {
  const entrance = useRef(new Animated.Value(0)).current;
  const typing = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const easing = Easing.out(Easing.cubic);
    const opening = Animated.timing(entrance, { toValue: 1, duration: 450, easing, useNativeDriver: true });
    opening.start();
    const move = (toValue: number) => () => {
      // A height cannot be animated by the native driver.
      Animated.timing(typing, { toValue, duration: 220, easing, useNativeDriver: false }).start();
    };
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', move(1));
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', move(0));
    return () => {
      opening.stop();
      shown.remove();
      hidden.remove();
    };
  }, [entrance, typing]);

  return { entrance, typing };
}

interface FieldProps extends TextInputProps {
  ref: React.Ref<TextInputInstance>;
  label: string;
  error?: string;
  trailing?: React.ReactNode;
}

function Field({ label, error, trailing, ref, ...input }: FieldProps) {
  const s = useStyles();
  const colors = useColors();
  const [focused, setFocused] = useState(false);

  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.inputBox, focused && s.inputBoxFocused, !!error && s.inputBoxError]}>
        <TextInput
          {...input}
          ref={ref}
          style={s.input}
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.inkMuted}
          accessibilityLabel={label}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {trailing}
      </View>
      {!!error && <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text>}
    </View>
  );
}

const useStyles = themedStyles((c) => ({
  screen: {
    flex: 1,
    backgroundColor: c.page,
  },
  flex: {
    flex: 1,
  },
  header: {
    backgroundColor: c.stage,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  photo: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  headerContent: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  back: {
    width: 44,
    height: 44,
    marginLeft: -6,
    borderRadius: 22,
    backgroundColor: c.photoButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 99,
    height: 66,
  },
  heading: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 24,
  },
  title: {
    color: c.onStage,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: c.onStageMuted,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
    marginTop: 4,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 20,
  },
  form: {
    width: '100%',
    maxWidth: 412,
    gap: 16,
  },
  field: {
    gap: 7,
  },
  label: {
    color: c.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: c.fieldLine,
    borderRadius: 14,
    backgroundColor: c.field,
    overflow: 'hidden',
  },
  inputBoxFocused: {
    borderColor: c.ink,
  },
  inputBoxError: {
    borderColor: c.danger,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: c.ink,
    // The box around it shows the focus.
    ...Platform.select({ web: { outlineStyle: 'none' } as object }),
  },
  eye: {
    width: 50,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    color: c.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  forgot: {
    alignSelf: 'flex-end',
    paddingTop: 10,
  },
  link: {
    color: c.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  failure: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: c.danger,
    borderRadius: 14,
  },
  failureText: {
    flex: 1,
    color: c.danger,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500',
  },
  submit: {
    flexDirection: 'row',
    minHeight: 54,
    gap: 10,
    borderRadius: 14,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDim: {
    opacity: 0.75,
  },
  submitText: {
    color: c.onInk,
    fontSize: 16,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  switchText: {
    color: c.inkMuted,
    fontSize: 14,
  },
  legal: {
    color: c.inkMuted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  legalStrong: {
    color: c.ink,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
}));
