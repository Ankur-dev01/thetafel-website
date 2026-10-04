import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientBackdrop } from '@/components/brand';
import { useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { useAuthStore } from '@/state/authStore';

// Shown when signed-in user's email is not yet confirmed.
// Polls Supabase every 4s while foregrounded; user can also refresh manually.
export function VerifyEmailScreen() {
  const session = useAuthStore((s) => s.session);
  const refresh = useAuthStore((s) => s.refresh);
  const signOut = useAuthStore((s) => s.signOut);
  const toast = useToast();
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
    toast.show('Checked. Still waiting for confirmation.', 'info');
  }

  return (
    <View style={styles.root}>
      <View style={StyleSheet.absoluteFill}>
        <GradientBackdrop variant="heroCinematic" />
      </View>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.header}>
            <Text variant="overline" tone="accent">
              THE TAFEL · MOBILE
            </Text>
            <Text variant="displayL" tone="inverse" style={{ marginTop: spacing.sm }}>
              Verify your email
            </Text>
            <Text tone="inverse" style={{ opacity: 0.8, marginTop: spacing.sm }}>
              We sent a confirmation link to{' '}
              <Text tone="inverse" variant="bodyStrong">
                {session?.user.email ?? 'your inbox'}
              </Text>
              . Tap the link on this device, then return to the app.
            </Text>
          </View>

          <View style={styles.card}>
            <Text variant="h2">Waiting for confirmation…</Text>
            <Text tone="secondary" style={{ marginTop: spacing.sm }}>
              This screen updates automatically once you&apos;ve verified. You
              can also tap below to check now.
            </Text>
            <View style={{ height: spacing.xl }} />
            <Button
              label={checking ? 'Checking…' : 'I have verified — check now'}
              onPress={handleCheckNow}
              loading={checking}
              fullWidth
              size="lg"
            />
            <View style={{ height: spacing.md }} />
            <Button
              label="Sign out"
              variant="ghost"
              onPress={signOut}
              fullWidth
            />
          </View>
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
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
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
