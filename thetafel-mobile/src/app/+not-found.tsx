import { router, usePathname } from 'expo-router';
import { View } from 'react-native';

import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';

export default function NotFound() {
  const pathname = usePathname();
  const { t } = useT();
  const canGoBack = router.canGoBack();
  return (
    <AuthLayout
      eyebrow={t('not_found.eyebrow')}
      title={t('not_found.title')}
      intro={t('not_found.body', { path: pathname })}
      onBack={canGoBack ? () => router.back() : undefined}
      backLabel={t('not_found.back')}>
      <View style={{ gap: spacing.md }}>
        <Button
          label={t('not_found.today')}
          icon="today"
          onPress={() => router.replace('/today')}
          fullWidth
          size="lg"
        />
        {canGoBack ? (
          <Button label={t('not_found.back')} variant="ghost" onPress={() => router.back()} fullWidth />
        ) : null}
      </View>
    </AuthLayout>
  );
}
