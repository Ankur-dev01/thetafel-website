// Notifications settings.
//
// Shows the OS permission state (push), lets staff open system settings
// when denied, and fires a local test notification on the `orders`
// channel so they can confirm the sound. The chime and haptics toggles
// remain local preferences. Push token registration is driven elsewhere
// (`src/lib/push.ts`); this screen only surfaces state and controls.

import * as Device from 'expo-device';
import { useCallback, useMemo, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { Card, useToast } from '@/components/composite';
import { Button, Text, Toggle } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useNotificationPrefs } from '@/hooks/useNotificationPrefs';
import { sendTestOrderNotification } from '@/lib/notifications';

export function NotificationsSettingsScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const toast = useToast();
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
  const [testing, setTesting] = useState(false);

  const permissionText = useMemo(() => {
    if (!Device.isDevice) return t('push_settings.state_unsupported');
    switch (permission) {
      case 'granted':
        return t('push_settings.state_granted');
      case 'denied':
        return t('push_settings.state_denied');
      default:
        return t('push_settings.state_undetermined');
    }
  }, [permission, t]);

  const handleRequestPermission = useCallback(async () => {
    setRequesting(true);
    try {
      await requestPermission();
    } finally {
      setRequesting(false);
    }
  }, [requestPermission]);

  const handleSendTest = useCallback(async () => {
    setTesting(true);
    try {
      const ok = await sendTestOrderNotification(
        t('push_settings.test_title'),
        t('push_settings.test_body'),
      );
      toast.show(
        ok ? t('push_settings.test_sent') : t('push_settings.test_failed'),
        ok ? 'success' : 'error',
      );
    } finally {
      setTesting(false);
    }
  }, [t, toast]);

  return (
    <View style={styles.body}>
      <Card padding="lg">
        <Text variant="overline" tone="muted">
          {t('push_settings.section')}
        </Text>
        <Text variant="h2" style={{ marginTop: spacing.xs }}>
          {permissionText}
        </Text>
        <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
          {permission === 'denied' && Device.isDevice
            ? t('push_settings.denied_notice')
            : t('push_settings.description')}
        </Text>
        {permission !== 'granted' && Platform.OS !== 'web' ? (
          <Button
            label={
              permission === 'denied'
                ? t('push_settings.open_settings')
                : t('push_settings.allow')
            }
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
        {permission === 'granted' ? (
          <Button
            label={t('push_settings.send_test')}
            variant="secondary"
            loading={testing}
            onPress={handleSendTest}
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
