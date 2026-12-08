import { useState } from 'react';
import { View } from 'react-native';

import { Notice, useToast } from '@/components/composite';
import { Button, Input } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';
import { useAuthStore } from '@/state/authStore';

import { AuthLayout } from './AuthLayout';

type Props = {
  onBack: () => void;
};

export function ForgotPasswordScreen({ onBack }: Props) {
  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset);
  const toast = useToast();
  const { t } = useT();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit() {
    if (!email.trim()) return;
    setSubmitting(true);
    const { ok } = await requestPasswordReset(email);
    setSubmitting(false);
    if (ok) {
      setSent(true);
      toast.show(t('auth.forgot.sent'), 'success');
    } else {
      toast.show(t('errors.generic'), 'error');
    }
  }

  return (
    <AuthLayout
      eyebrow={t('auth.eyebrow')}
      title={t('auth.forgot.title')}
      intro={t('auth.forgot.subtitle')}
      onBack={onBack}
      backLabel={t('auth.forgot.back')}>
      {sent ? (
        <View style={{ gap: spacing.lg }}>
          <Notice tone="done" icon="mail">
            {t('auth.forgot.sent')}
          </Notice>
          <Button label={t('auth.forgot.back')} icon="chevL" onPress={onBack} fullWidth size="lg" />
        </View>
      ) : (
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
            returnKeyType="send"
            onSubmitEditing={handleSubmit}
            editable={!submitting}
          />
          <Button
            label={submitting ? t('auth.forgot.sending') : t('auth.forgot.send')}
            icon={submitting ? undefined : 'mail'}
            onPress={handleSubmit}
            loading={submitting}
            disabled={!email.trim() || submitting}
            fullWidth
            size="lg"
          />
          <Button
            label={t('common.cancel')}
            variant="ghost"
            onPress={onBack}
            disabled={submitting}
            fullWidth
          />
        </View>
      )}
    </AuthLayout>
  );
}
