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

import { GradientBackdrop } from '@/components/brand';
import { useToast } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { useT } from '@/i18n';
import { useAuthStore } from '@/state/authStore';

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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('auth.forgot.back')}
            onPress={onBack}
            hitSlop={12}
            style={styles.back}>
            <Text tone="inverse">{`‹ ${t('common.back')}`}</Text>
          </Pressable>

          <View style={styles.header}>
            <Text variant="overline" tone="accent">
              {t('auth.eyebrow')}
            </Text>
            <Text variant="displayL" tone="inverse" style={{ marginTop: spacing.sm }}>
              {t('auth.forgot.title')}
            </Text>
            <Text
              tone="inverse"
              style={{ opacity: 0.8, marginTop: spacing.sm }}>
              {t('auth.forgot.subtitle')}
            </Text>
          </View>

          <View style={styles.card}>
            {sent ? (
              <View style={{ gap: spacing.base }}>
                <Text variant="h2">{t('auth.forgot.title')}</Text>
                <Text tone="secondary">{t('auth.forgot.sent')}</Text>
                <Button label={t('auth.forgot.back')} onPress={onBack} fullWidth size="lg" />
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
  back: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  header: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xs,
  },
  card: {
    backgroundColor: palette.cream,
    borderRadius: 24,
    padding: spacing.xl,
    shadowColor: palette.earth,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 8,
  },
});
