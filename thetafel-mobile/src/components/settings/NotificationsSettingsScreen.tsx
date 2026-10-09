// Phase 13 · Notifications settings.
//
// Local-only preferences: chime (new-order sound via local notification —
// see src/lib/notifications.ts for why it's not a custom audio asset) and
// haptics, plus the OS notification permission. No push registration here —
// there's no backend to register a device token with (PRD §51 Q4).

import { useCallback, useMemo, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Button, Text, Toggle } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useNotificationPrefs } from '@/hooks/useNotificationPrefs';

function permissionLabel(status: string): string {
  switch (status) {
    case 'granted':
      return 'Allowed';
    case 'denied':
      return 'Denied';
    default:
      return 'Not requested yet';
  }
}

export function NotificationsSettingsScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const {
    chimeEnabled,
    hapticsEnabled,
    permission,
    loading,
    setChimeEnabled,
    setHapticsEnabled,
    requestPermission,
  } = useNotificationPrefs();
  const [requesting, setRequesting] = useState(false);

  const handleRequestPermission = useCallback(async () => {
    setRequesting(true);
    try {
      await requestPermission();
    } finally {
      setRequesting(false);
    }
  }, [requestPermission]);

  return (
    <View style={styles.body}>
      <Card padding="lg">
        <Text variant="overline" tone="muted">
          OS PERMISSION
        </Text>
        <Text variant="h2" style={{ marginTop: spacing.xs }}>
          {permissionLabel(permission)}
        </Text>
        <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
          Needed for the new-order chime to make a sound. This does not
          register for push notifications — there is no backend for that
          yet.
        </Text>
        {permission !== 'granted' && Platform.OS !== 'web' ? (
          <Button
            label={permission === 'denied' ? 'Open system settings' : 'Allow notifications'}
            variant="secondary"
            loading={requesting}
            onPress={
              permission === 'denied'
                ? () => Linking.openSettings()
                : handleRequestPermission
            }
            style={{ marginTop: spacing.base }}
            fullWidth
          />
        ) : null}
      </Card>

      <Card padding="none" style={{ marginTop: spacing.md }}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text variant="bodyStrong">New-order chime</Text>
            <Text tone="secondary" variant="caption">
              Play a sound when a new order comes in while the app is open.
            </Text>
          </View>
          <Toggle
            value={chimeEnabled}
            onValueChange={setChimeEnabled}
            disabled={loading}
            accessibilityLabel={t("a11y_labels.toggleChime")}
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text variant="bodyStrong">Haptics</Text>
            <Text tone="secondary" variant="caption">
              Vibrate on new orders and destructive confirmations.
            </Text>
          </View>
          <Toggle
            value={hapticsEnabled}
            onValueChange={setHapticsEnabled}
            disabled={loading}
            accessibilityLabel={t("a11y_labels.toggleHaptics")}
          />
        </View>
      </Card>

      <Card padding="lg" style={{ marginTop: spacing.md }}>
        <Text tone="secondary" variant="caption">
          Background delivery (a chime while the app is closed) needs push
          notifications, which need server-side work not built yet — this
          screen only covers in-app feedback while The Tafel is open.
        </Text>
      </Card>
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  body: {
    padding: spacing.lg,
    backgroundColor: semantic.bg.default,
    flexGrow: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.base,
    gap: spacing.base,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: semantic.border.default,
    marginHorizontal: spacing.base,
  },
});
