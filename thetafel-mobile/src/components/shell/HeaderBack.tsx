import { router } from 'expo-router';

import { IconButton } from '@/components/primitives';
import { useT } from '@/i18n';

// Back button for stack headers (redesign): a round raised button on the
// ink shell with the hand-drawn chevron, replacing the platform arrow.
export function HeaderBack({ canGoBack }: { canGoBack?: boolean }) {
  const { t } = useT();
  if (!canGoBack) return null;
  return (
    <IconButton
      icon="chevL"
      variant="shell"
      size={40}
      accessibilityLabel={t('common.back')}
      onPress={() => router.back()}
      style={{ marginRight: 8 }}
    />
  );
}
