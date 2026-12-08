import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Notice, useToast } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useAuthStore } from '@/state/authStore';

import { AuthLayout } from './AuthLayout';

const SIGNUP_URL = 'https://www.thetafel.nl';

type Props = {
  onForgotPassword: () => void;
};

export function LoginScreen({ onForgotPassword }: Props) {
  const signIn = useAuthStore((s) => s.signIn);
  const toast = useToast();
  const { t } = useT();
  const { semantic } = useTheme();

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
    <AuthLayout eyebrow={t('auth.eyebrow')} title={t('auth.login.title')} intro={t('auth.login.intro')}>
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
          <View accessibilityLiveRegion="polite">
            <Notice tone="danger" icon="alert">
              {serverError}
            </Notice>
          </View>
        ) : null}

        <Button
          label={submitting ? t('auth.login.signingIn') : t('auth.login.signIn')}
          icon={submitting ? undefined : 'arrow'}
          onPress={handleSubmit}
          disabled={!canSubmit}
          loading={submitting}
          fullWidth
          size="lg"
        />
      </View>

      <View style={[styles.footer, { borderTopColor: semantic.border.default }]}>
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
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  forgotWrap: {
    alignSelf: 'flex-end',
    paddingVertical: spacing.xs,
  },
  footer: {
    marginTop: spacing.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.lg,
  },
  signupLink: {
    textDecorationLine: 'underline',
  },
});
