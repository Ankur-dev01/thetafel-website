// Notifications settings.
//
// Shows the OS permission state (push), lets staff open system settings
// when denied, and fires a local test notification on the orders channel
// (`orders_alert_v1`) so they can confirm the sound. The new-order sound
// (APP-11: ON by default for kitchen staff) and haptics toggles are
// per-device preferences; "Test geluid" plays the in-app chime once, and a
// warning shows when the OS would keep new orders silent. Push token registration is driven elsewhere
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
import { playChimeSound } from '@/lib/chimeSound';
import { openAppNotificationSettings, sendTestOrderNotification } from '@/lib/notifications';

export function NotificationsSettingsScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const toast = useToast();
  const {
    chimeEnabled,
    hapticsEnabled,
    permission,
    ordersChannelAudible,
    loading,
    setChimeEnabled,
    setHapticsEnabled,
    requestPermission,
  } = useNotificationPrefs();
  const [requesting, setRequesting] = useState(false);
  const [testing, setTesting] = useState(false);
  const silencedByOs =
    Platform.OS !== 'web' &&
    Device.isDevice &&
    (permission === 'denied' || ordersChannelAudible === false);

  const handleTestSound = useCallback(async () => {
    const ok = await playChimeSound();
    if (!ok) toast.show(t('push_settings.test_sound_failed'), 'error');
  }, [t, toast]);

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
            <Text variant="bodyStrong">{t('push_settings.chime_title')}</Text>
            <Text tone="secondary" variant="caption">
              {t('push_settings.chime_body')}
            </Text>
          </View>
          <Toggle
            value={chimeEnabled}
            onValueChange={setChimeEnabled}
            disabled={loading}
            accessibilityLabel={t("a11y_labels.toggleChime")}
          />
        </View>
        <View style={styles.actionRow}>
          <Button
            label={t('push_settings.test_sound')}
            variant="secondary"
            size="sm"
            onPress={handleTestSound}
          />
        </View>
        {silencedByOs ? (
          <View style={styles.warning}>
            <Text tone="secondary" variant="caption">
              {permission === 'denied'
                ? t('push_settings.permission_off')
                : t('push_settings.channel_muted')}
            </Text>
            <Button
              label={t('push_settings.open_notification_settings')}
              variant="secondary"
              size="sm"
              onPress={() => void openAppNotificationSettings()}
              style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
            />
          </View>
        ) : null}
        <View style={styles.divider} />
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text variant="bodyStrong">{t('push_settings.haptics_title')}</Text>
            <Text tone="secondary" variant="caption">
              {t('push_settings.haptics_body')}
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
  actionRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.base,
  },
  warning: {
    marginHorizontal: spacing.base,
    marginBottom: spacing.base,
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: semantic.bg.muted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: semantic.border.default,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: semantic.border.default,
    marginHorizontal: spacing.base,
  },
});
