// Contract §5.3: on a real device, after login and /me, show one short
// in-app explanation screen the first time we need notifications, then
// hand off to the OS permission prompt. The decision is persisted so
// staff aren't nagged on every launch.
//
// All API calls are wrapped in try/catch — nothing here is allowed to
// block the app shell or the auth flow.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import { useEffect, useMemo, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { getNotificationPermission } from '@/lib/notifications';
import { registerCurrentToken, requestPushPermissionAndRegister } from '@/lib/push';
import { useMeStore } from '@/state/meStore';

const ASKED_KEY = 'tafel.push.explained.v1';

export function PushPermissionGate() {
  const meReady = useMeStore((s) => s.status === 'ready');
  const [visible, setVisible] = useState(false);
  const [working, setWorking] = useState(false);
  const { semantic } = useTheme();
  const { t } = useT();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);

  useEffect(() => {
    let cancelled = false;
    if (!meReady) return;
    if (!Device.isDevice) return;
    (async () => {
      try {
        const [permission, askedRaw] = await Promise.all([
          getNotificationPermission(),
          AsyncStorage.getItem(ASKED_KEY),
        ]);
        if (cancelled) return;
        if (permission === 'granted') {
          // Already granted — just refresh the token server-side.
          void registerCurrentToken();
          return;
        }
        if (permission === 'denied') {
          // OS has a final denial; the Settings → Notifications screen
          // owns the "Open settings" path. Don't nag here.
          return;
        }
        if (askedRaw === '1') return;
        setVisible(true);
      } catch {
        // Silently skip the explainer on any storage error.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [meReady]);

  const dismiss = async (shouldAsk: boolean) => {
    setWorking(true);
    try {
      await AsyncStorage.setItem(ASKED_KEY, '1');
    } catch {
      // Non-fatal.
    }
    if (shouldAsk) {
      try {
        await requestPushPermissionAndRegister();
      } catch {
        // Permission failures are already logged in push.ts.
      }
    }
    setVisible(false);
    setWorking(false);
  };

  if (!visible) return null;
  return (
    <Modal
      visible
      animationType="fade"
      transparent
      onRequestClose={() => void dismiss(false)}>
      <View style={styles.scrim}>
        <Card padding="lg" style={styles.card}>
          <Text variant="h2">{t('push_permission.title')}</Text>
          <Text tone="secondary" style={{ marginTop: spacing.sm }}>
            {t('push_permission.body')}
          </Text>
          <View style={styles.actions}>
            <Button
              label={t('push_permission.not_now')}
              variant="secondary"
              onPress={() => void dismiss(false)}
              disabled={working}
            />
            <Button
              label={t('push_permission.allow')}
              onPress={() => void dismiss(true)}
              loading={working}
            />
          </View>
        </Card>
      </View>
    </Modal>
  );
}

const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    scrim: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      padding: spacing.lg,
      justifyContent: 'center',
    },
    card: {
      backgroundColor: semantic.bg.elevated,
    },
    actions: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
  });
