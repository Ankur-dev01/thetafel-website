import { useMemo } from 'react';
import { router, usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

export default function NotFound() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const pathname = usePathname();
  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <Card padding="lg">
          <Text variant="overline" tone="accent">
            THE TAFEL · 404
          </Text>
          <Text variant="h1" style={{ marginTop: spacing.sm }}>
            Route not found
          </Text>
          <Text tone="secondary" style={{ marginTop: spacing.sm }}>
            We couldn&apos;t find a screen for {pathname}. It may have moved or
            never existed.
          </Text>
          <View style={{ height: spacing.xl }} />
          <Button
            label="Go to Today"
            onPress={() => router.replace('/today')}
            fullWidth
          />
          {router.canGoBack() ? (
            <>
              <View style={{ height: spacing.md }} />
              <Button label="Go back" variant="ghost" onPress={() => router.back()} fullWidth />
            </>
          ) : null}
        </Card>
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.night,
  },
  safe: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: semantic.bg.default,
  },
});
