import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { palette, semantic, spacing } from '@/design-system';

// Expo Router calls the exported `ErrorBoundary` from any route file with
// `{ error, retry }`. This is the app-wide fallback used from the root layout.
type Props = {
  error: Error;
  retry: () => void;
};

export function RootErrorBoundary({ error, retry }: Props) {
  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Card padding="lg">
            <Text variant="overline" tone="accent">
              THE TAFEL · UNEXPECTED ERROR
            </Text>
            <Text variant="h1" style={{ marginTop: spacing.sm }}>
              Something broke
            </Text>
            <Text tone="secondary" style={{ marginTop: spacing.sm }}>
              The app hit an unrecoverable error. Try again — if it keeps
              happening, sign out and back in.
            </Text>
            <View style={styles.errorBox}>
              <Text tone="inverse" variant="caption">
                {error?.message ?? String(error)}
              </Text>
            </View>
            <Button label="Try again" onPress={retry} fullWidth />
            <View style={{ height: spacing.md }} />
            <Button
              label="Go to Today"
              variant="ghost"
              onPress={() => {
                retry();
                router.replace('/today');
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
    backgroundColor: palette.night,
  },
  safe: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  errorBox: {
    backgroundColor: palette.danger,
    padding: spacing.md,
    borderRadius: 12,
    marginVertical: spacing.base,
  },
});
