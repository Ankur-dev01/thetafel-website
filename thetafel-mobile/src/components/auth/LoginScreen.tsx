import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientBackdrop, Logo } from '@/components/brand';
import { useToast } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { useT } from '@/i18n';
import { useAuthStore } from '@/state/authStore';

const SIGNUP_URL = 'https://www.thetafel.nl';

type Props = {
  onForgotPassword: () => void;
};

export function LoginScreen({ onForgotPassword }: Props) {
  const signIn = useAuthStore((s) => s.signIn);
  const toast = useToast();
  const { t } = useT();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();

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

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={StyleSheet.absoluteFill}>
        <GradientBackdrop variant="heroCinematic" />
      </View>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Logo tone="cream" size={36} />
            <Text
              variant="overline"
              tone="accent"
              style={{ marginTop: spacing.lg }}>
              {t('auth.eyebrow')}
            </Text>
            {/* The login backdrop is always dark, so header text is always
                cream — `tone="inverse"` flips to dark grey in dark mode. */}
            <Text variant="displayL" style={{ marginTop: spacing.sm, color: palette.cream }}>
              {t('auth.login.title')}
            </Text>
            <Text style={{ opacity: 0.8, marginTop: spacing.sm, color: palette.cream }}>
              {t('auth.login.intro')}
            </Text>
          </View>

          <View style={styles.card}>
            <View style={{ gap: spacing.base }}>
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
                error={emailError}
                editable={!submitting}
              />
              <Input
                label={t('auth.login.passwordLabel')}
                placeholder={t('auth.login.passwordPlaceholder')}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                textContentType="password"
                importantForAutofill="yes"
                returnKeyType="done"
                onSubmitEditing={() => canSubmit && handleSubmit()}
                error={passwordError}
                editable={!submitting}
              />

              <Pressable
                accessibilityRole="link"
                onPress={onForgotPassword}
                hitSlop={8}
                style={styles.forgotWrap}>
                <Text tone="accent" variant="bodyStrong">
                  {t('auth.login.forgot')}
                </Text>
              </Pressable>

              {serverError ? (
                <View style={styles.errorBanner} accessibilityLiveRegion="polite">
                  <Text tone="inverse" variant="caption">
                    {serverError}
                  </Text>
                </View>
              ) : null}

              <Button
                label={submitting ? t('auth.login.signingIn') : t('auth.login.signIn')}
                onPress={handleSubmit}
                disabled={!canSubmit}
                loading={submitting}
                fullWidth
                size="lg"
              />
            </View>

            <View style={styles.footer}>
              <Text tone="secondary" variant="caption" style={{ textAlign: 'center' }}>
                {t('auth.login.signupPrefix')}
                <Text
                  tone="accent"
                  variant="caption"
                  style={styles.signupLink}
                  onPress={() => {
                    WebBrowser.openBrowserAsync(SIGNUP_URL).catch(() => {});
                  }}
                  accessibilityRole="link">
                  {t('auth.login.signupLink')}
                </Text>
                {t('auth.login.signupSuffix')}
              </Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.night,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxl,
    gap: spacing.xs,
  },
  card: {
    backgroundColor: palette.cream,
    borderRadius: 24,
    padding: spacing.xl,
    gap: spacing.lg,
    shadowColor: palette.earth,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 8,
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    paddingVertical: spacing.xs,
  },
  errorBanner: {
    backgroundColor: palette.danger,
    padding: spacing.md,
    borderRadius: 12,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(30,21,8,0.12)',
    paddingTop: spacing.base,
  },
  signupLink: {
    textDecorationLine: 'underline',
  },
});
