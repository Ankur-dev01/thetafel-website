import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, ListRow, useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { ScreenHeader } from '@/components/shell';
import { fontFamily, palette, semantic, spacing } from '@/design-system';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useAuthStore } from '@/state/authStore';

type Section = {
  key: string;
  title: string;
  subtitle: string;
};

const SECTIONS: readonly Section[] = [
  { key: 'booking', title: 'Booking', subtitle: 'Accept mode, deposits, lead time' },
  { key: 'floor', title: 'Floor', subtitle: 'Zones and tables' },
  { key: 'hours', title: 'Opening hours', subtitle: 'Weekday schedule and exceptions' },
  { key: 'ordering', title: 'Ordering', subtitle: 'Minimum order, prep time' },
  { key: 'payments', title: 'Payments', subtitle: 'Mollie status (web deep-link)' },
  { key: 'qr', title: 'QR', subtitle: 'Style and downloadable pack' },
] as const;

export default function SettingsHome() {
  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);
  const toast = useToast();
  const bottomInset = useBottomContentInset();

  async function handleSignOut() {
    await signOut();
    toast.show('Signed out.', 'info');
  }

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          eyebrow="THE TAFEL · SETTINGS"
          title="Settings"
          subtitle="Configure how your restaurant runs on The Tafel."
        />
      </SafeAreaView>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}>
        <Card padding="none">
          <ListRow
            title="Share your menu"
            subtitle="Venue QR + public link for guests"
            trailing={<Text tone="muted" style={styles.chev}>›</Text>}
            onPress={() => router.push('/settings/share')}
          />
          <View style={styles.divider} />
          <ListRow
            title="Guests"
            subtitle="Guest list and visit history"
            trailing={<Text tone="muted" style={styles.chev}>›</Text>}
            onPress={() => router.push('/settings/guests')}
          />
          <View style={styles.divider} />
          <ListRow
            title="Analytics"
            subtitle="Revenue, covers and top items"
            trailing={<Text tone="muted" style={styles.chev}>›</Text>}
            onPress={() => router.push('/settings/analytics')}
          />
          <View style={styles.divider} />
          <ListRow
            title="Notifications"
            subtitle="Chime and haptics for new orders"
            trailing={<Text tone="muted" style={styles.chev}>›</Text>}
            onPress={() => router.push('/settings/notifications')}
          />
          <View style={styles.divider} />
          {SECTIONS.map((section, i) => (
            <View key={section.key}>
              <ListRow
                title={section.title}
                subtitle={section.subtitle}
                trailing={<Text tone="muted" style={styles.chev}>›</Text>}
                onPress={() => router.push(`/settings/${section.key}` as const)}
              />
              {i < SECTIONS.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>

        <Card style={{ marginTop: spacing.lg }}>
          <Text variant="overline" tone="muted">
            ACCOUNT
          </Text>
          <Text
            variant="bodyStrong"
            style={{ marginTop: spacing.xs }}
            numberOfLines={1}>
            {session?.user.email ?? '—'}
          </Text>
          <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
            Session persisted in the OS keychain. Sign out to wipe local
            credentials from this device.
          </Text>
          <View style={{ height: spacing.base }} />
          <Button
            label="Sign out"
            variant="destructive"
            onPress={handleSignOut}
            fullWidth
          />
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: semantic.border.default,
    marginHorizontal: spacing.base,
  },
  chev: {
    fontSize: 22,
    fontFamily: fontFamily.body,
    color: palette.stone,
  },
});
