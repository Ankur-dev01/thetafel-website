// Pause / billing banners on Today, driven by /me.
//
// Three states, in priority order:
//   1. `restaurant.paused === true` — one of three pause reasons
//      (manual / billing_suspended / subscription_cancelled). Shown as
//      an orange/red banner.
//   2. `billing_status === 'past_due'` — a warning banner, NOT a pause
//      yet (contract §4 is explicit that `pause_reason` and
//      `billing_status` are independent fields).
//   3. Otherwise nothing.
//
// Owner / manager with `can.pause_restaurant` also get a Pause button
// (or Resume while paused). The call fires `restaurant/pause|resume`
// and refreshes /me so the banner picks up the new state immediately.

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { pauseRestaurant, resumeRestaurant, TafelApiError } from '@/api';
import { useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { useCan } from '@/hooks/useMe';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useMeStore } from '@/state/meStore';

export function RestaurantStatusBanner() {
  const { semantic } = useTheme();
  const { t } = useT();
  const toast = useToast();
  const canPause = useCan('pause_restaurant');
  const refreshMe = useMeStore((s) => s.refresh);
  const restaurant = useMeStore((s) => s.data?.restaurant);
  const [busy, setBusy] = useState(false);

  if (!restaurant) return null;

  const paused = restaurant.paused;
  const reason = restaurant.pause_reason;
  const pastDue = restaurant.billing_status === 'past_due';

  if (!paused && !pastDue) return null;

  const message = paused
    ? reason === 'billing_suspended'
      ? t('today.banners.pausedBilling')
      : reason === 'subscription_cancelled'
        ? t('today.banners.pausedCancelled')
        : t('today.banners.pausedManual')
    : t('today.banners.pastDue');

  const tintBg = paused ? '#5a1f08' : '#4a3b08';
  const tintText = paused ? '#ffe8d8' : '#fff5c7';

  async function handleToggle() {
    const action = restaurant?.paused ? 'resume' : 'pause';
    setBusy(true);
    try {
      if (action === 'pause') await pauseRestaurant();
      else await resumeRestaurant();
      await refreshMe();
      toast.show(
        action === 'pause' ? t('today.banners.paused') : t('today.banners.resumed'),
        'success',
      );
    } catch (err) {
      if (err instanceof TafelApiError && err.code === 'forbidden') {
        toast.show(t('errors.forbidden'), 'error');
      } else {
        toast.show(t('today.banners.failed'), 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.wrap, { backgroundColor: tintBg }]}>
      <Text style={[styles.text, { color: tintText }]}>{message}</Text>
      {canPause ? (
        <View style={{ marginTop: spacing.sm }}>
          <Button
            label={
              paused
                ? busy
                  ? t('common.loading')
                  : t('today.banners.resume')
                : busy
                  ? t('common.loading')
                  : t('today.banners.pause')
            }
            variant={paused ? 'primary' : 'secondary'}
            onPress={handleToggle}
            loading={busy}
            disabled={busy}
            fullWidth
          />
        </View>
      ) : null}
      {/* Reference `semantic` to keep the theme-flip connection; the banner
          tints are deliberately dark-on-dark regardless of mode. */}
      <View style={{ height: 0, backgroundColor: semantic.border.default }} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    padding: spacing.base,
    borderRadius: 16,
    marginBottom: spacing.lg,
  },
  text: {
    fontWeight: '600' as const,
    color: palette.cream,
  },
});
