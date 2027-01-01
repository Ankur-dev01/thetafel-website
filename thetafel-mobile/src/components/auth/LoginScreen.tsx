import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type TextInput,
} from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/brand';
import { Notice, useToast } from '@/components/composite';
import { Icon } from '@/components/kit';
import { Button, Input, Text } from '@/components/primitives';
import { fontFamily, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { BLOCK_MAX_WIDTH } from '@/hooks/useWideLayout';
import { useT } from '@/i18n';
import { useAuthStore } from '@/state/authStore';

import { LanguageSwitch } from './LanguageSwitch';
import { LiveClock, LoginBackdrop, Ticker } from './LoginBackdrop';

type Props = {
  onForgotPassword: () => void;
};

export function LoginScreen({ onForgotPassword }: Props) {
  const signIn = useAuthStore((s) => s.signIn);
  const toast = useToast();
  const { t } = useT();
  const { semantic, isDark } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();

  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<TextInput>(null);
  const insets = useSafeAreaInsets();

  const canSubmit = email.trim().length > 0 && password.length > 0 && !submitting;

  async function handleSubmit() {
    setServerError(null);
    setEmailError(undefined);
    setPasswordError(undefined);

    if (!email.trim()) {
      setEmailError(t('auth.login.emailRequired'));
      return;
    }
    if (!password) {
      setPasswordError(t('auth.login.passwordRequired'));
      return;
    }

    setSubmitting(true);
    const { ok, error } = await signIn(email, password);
    setSubmitting(false);

    if (!ok) {
      // authStore returns an i18n key (APP-12).
      const msg = error ? t(error) : t('auth.login.fail');
      setServerError(msg);
      toast.show(msg, 'error');
    } else {
      toast.show(t('auth.login.welcome'), 'success');
    }
  }

  const heroLines = [t('auth.hero.line1'), t('auth.hero.line2'), t('auth.hero.line3')];

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LoginBackdrop />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}>
        {/* Top bar: wordmark + language */}
        <Animated.View entering={FadeIn.duration(400)} style={styles.topRow}>
          <Logo tone="cream" size={24} style={{ paddingHorizontal: 0, paddingVertical: 0 }} />
          <LanguageSwitch />
        </Animated.View>

        {/* Hero */}
        <View style={styles.hero}>
          <Animated.View entering={FadeIn.duration(400)} style={styles.clockRow}>
            <LiveClock />
          </Animated.View>
          <Animated.Text entering={FadeInDown.duration(500).delay(80)} style={styles.eyebrow}>
            {t('auth.hero.eyebrow')}
          </Animated.Text>
          {heroLines.map((line, i) => (
            <Animated.Text
              key={i}
              entering={FadeInDown.duration(560).delay(160 + i * 110).springify().damping(18)}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              style={[styles.heroLine, i === heroLines.length - 1 && styles.heroAccent]}>
              {line}
            </Animated.Text>
          ))}
          <Animated.View entering={FadeIn.duration(700).delay(600)} style={{ marginTop: spacing.lg }}>
            <Ticker text={t('auth.hero.ticker')} />
          </Animated.View>
        </View>

        {/* Form card */}
        <Animated.View
          entering={FadeInDown.duration(600).delay(420).springify().damping(20)}
          style={[
            styles.card,
            { backgroundColor: semantic.bg.default },
            isDark && { borderWidth: 1, borderColor: semantic.shell.hairline },
          ]}>
          <View style={styles.cardHead}>
            <View style={{ flex: 1 }}>
              <Text variant="h1">{t('auth.login.cardTitle')}</Text>
              <Text variant="caption" tone="muted" style={{ marginTop: 4 }}>
                {t('auth.login.cardIntro')}
              </Text>
            </View>
            <View style={[styles.keyDisc, { backgroundColor: semantic.ink.bg }]}>
              <Icon name="door" size={22} color={semantic.ink.fg} />
            </View>
          </View>

          <View style={{ gap: spacing.md }}>
            <Input
              label={t('auth.login.emailLabel')}
              placeholder={t('auth.login.emailPlaceholder')}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              keyboardType="email-address"
              importantForAutofill="yes"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              blurOnSubmit={false}
              error={emailError}
              editable={!submitting}
              leadingIcon={<Icon name="mail" size={20} color={semantic.text.muted} />}
            />
            <Input
              ref={passwordRef}
              label={t('auth.login.passwordLabel')}
              placeholder={t('auth.login.passwordPlaceholder')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              importantForAutofill="yes"
              returnKeyType="go"
              onSubmitEditing={() => canSubmit && handleSubmit()}
              error={passwordError}
              editable={!submitting}
              leadingIcon={<Icon name="shield" size={20} color={semantic.text.muted} />}
              trailingIcon={
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? t('auth.login.hidePassword') : t('auth.login.showPassword')
                  }>
                  <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} color={semantic.text.muted} />
                </Pressable>
              }
            />

            <Pressable
              accessibilityRole="link"
              onPress={onForgotPassword}
              hitSlop={8}
              style={styles.forgotWrap}>
              <Text tone="accent" variant="bodyStrong" style={{ fontSize: 14 }}>
                {t('auth.login.forgot')}
              </Text>
            </Pressable>

            {serverError ? (
              <Animated.View entering={FadeInDown.duration(220)} accessibilityLiveRegion="polite">
                <Notice tone="danger" icon="alert">
                  {serverError}
                </Notice>
              </Animated.View>
            ) : null}

            <Button
              label={submitting ? t('auth.login.signingIn') : t('auth.login.signIn')}
              icon={submitting ? undefined : 'arrow'}
              onPress={handleSubmit}
              disabled={submitting}
              loading={submitting}
              fullWidth
              size="lg"
            />
          </View>
        </Animated.View>

        {/* Plain text on purpose: the app stores don't allow a link from the
            app to a page that sells the subscription (the homepage does). */}
        <Animated.View entering={FadeIn.duration(500).delay(800)}>
          <Text style={[styles.existingOnly, { paddingBottom: insets.bottom + spacing.lg }]}>
            {t('auth.login.existingOnly')}
          </Text>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#101010' },
  scroll: {
    flexGrow: 1,
    width: '100%',
    maxWidth: BLOCK_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  hero: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.sm,
    paddingTop: 36,
    paddingBottom: spacing.xl,
  },
  clockRow: { flexDirection: 'row', marginBottom: spacing.lg },
  eyebrow: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#ff8d34',
    marginBottom: spacing.md,
  },
  heroLine: {
    fontFamily: fontFamily.display,
    fontSize: 76,
    lineHeight: 70,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
    color: '#fff6ec',
  },
  heroAccent: { color: '#ff6e0d' },
  card: {
    borderRadius: 34,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  keyDisc: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  forgotWrap: { alignSelf: 'flex-end', paddingVertical: 2 },
  existingOnly: {
    fontFamily: fontFamily.body,
    fontSize: 14,
    textAlign: 'center',
    paddingTop: spacing.lg,
    color: 'rgba(255,246,236,0.6)',
  },
});
