import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Notice, useToast } from '@/components/composite';
import { Button } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';
import { useAuthStore } from '@/state/authStore';

import { AuthLayout } from './AuthLayout';

// Shown when signed-in user's email is not yet confirmed.
// Polls Supabase every 4s while foregrounded; user can also refresh manually.
export function VerifyEmailScreen() {
  const session = useAuthStore((s) => s.session);
  const refresh = useAuthStore((s) => s.refresh);
  const signOut = useAuthStore((s) => s.signOut);
  const toast = useToast();
  const { t } = useT();
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      refresh().catch(() => {});
    }, 4000);
    return () => clearInterval(id);
  }, [refresh]);

  async function handleCheckNow() {
    setChecking(true);
    await refresh();
    setChecking(false);
    toast.show(t('auth.verify.resent'), 'info');
  }

  return (
    <AuthLayout
      eyebrow={t('auth.eyebrow')}
      title={t('auth.verify.title')}
      intro={t('auth.verify.subtitle', { email: session?.user.email ?? '' })}>
      <View style={{ gap: spacing.md }}>
        <Notice tone="attention" icon="mail" title={session?.user.email ?? undefined}>
          {t('auth.verify.title')}
        </Notice>
        <View style={{ height: spacing.sm }} />
        <Button
          label={checking ? t('common.loading') : t('auth.verify.resend')}
          icon={checking ? undefined : 'refresh'}
          onPress={handleCheckNow}
          loading={checking}
          fullWidth
          size="lg"
        />
        <Button
          label={t('auth.verify.signOut')}
          icon="logout"
          variant="ghost"
          onPress={signOut}
          fullWidth
        />
      </View>
    </AuthLayout>
  );
}
