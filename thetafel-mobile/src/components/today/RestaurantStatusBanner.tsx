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
import { fontFamily, radius, spacing } from '@/design-system';
import { Icon } from '@/components/kit/Icon';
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

  // Redesign: paused = orange "in progress" block, past due = ochre
  // "needs attention" block; ink text and an ink icon tile on both.
  const tintBg = paused ? semantic.tone.progress.bg : semantic.tone.attention.bg;
  const tintText = '#101010';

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
      <View style={styles.top}>
        <View style={styles.iconTile}>
          <Icon name={paused ? 'pause' : 'alert'} size={20} color={tintBg} strokeWidth={2.1} />
        </View>
        <Text style={[styles.text, { color: tintText }]}>{message}</Text>
      </View>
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
            variant="ink"
            onPress={handleToggle}
            loading={busy}
            disabled={busy}
            fullWidth
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    padding: spacing.base,
    borderRadius: radius.card,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconTile: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#101010', alignItems: 'center', justifyContent: 'center' },
  text: {
    flex: 1,
    fontFamily: fontFamily.bodySemibold,
    fontSize: 15,
    lineHeight: 21,
  },
});
