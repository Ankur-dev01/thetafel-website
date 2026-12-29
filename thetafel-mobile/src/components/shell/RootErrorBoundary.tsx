import * as Sentry from '@sentry/react-native';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { homeAppTab } from '@/lib/appTabs';
import { useMeStore } from '@/state/meStore';

// Expo Router calls the exported `ErrorBoundary` from any route file with
// `{ error, retry }`. This is the app-wide fallback used from the root layout.
type Props = {
  error: Error;
  retry: () => void;
};

export function RootErrorBoundary({ error, retry }: Props) {
  const { semantic } = useTheme();
  const { t } = useT();
  // Expo Router has already caught the error, so Sentry only hears of it from here.
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  // APP-12: kitchen has no Today tab — "go home" must go to a tab they can open.
  const home = homeAppTab(useMeStore((s) => s.data));
  return (
    <View style={styles.root}>
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.safe, { backgroundColor: semantic.bg.default }]}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Card padding="lg">
            <Text variant="overline" tone="accent">
              {t('shell.errorBoundary.eyebrow')}
            </Text>
            <Text variant="displayL" style={{ marginTop: spacing.sm }}>
              {t('shell.errorBoundary.title')}
            </Text>
            <Text tone="secondary" style={{ marginTop: spacing.sm }}>
              {t('shell.errorBoundary.subtitle')}
            </Text>
            <View style={[styles.errorBox, { backgroundColor: semantic.tone.danger.bg }]}>
              <Text variant="numS" style={{ color: semantic.tone.danger.fg }}>
                {error?.message ?? String(error)}
              </Text>
            </View>
            <Button label={t('shell.errorBoundary.action')} onPress={retry} fullWidth />
            <View style={{ height: spacing.md }} />
            <Button
              label={t(home === 'today' ? 'labels.goToToday' : 'labels.goHome')}
              variant="ghost"
              onPress={() => {
                retry();
                router.replace(`/${home}`);
              }}
              fullWidth
            />
          </Card>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#101010',
  },
  safe: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: 16,
    marginVertical: spacing.base,
  },
});
