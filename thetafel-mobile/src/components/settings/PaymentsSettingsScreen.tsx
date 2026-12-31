// Phase 12 · Payments settings.
//
// Read-only Mollie status (GET /api/v1/restaurants/mollie/status — the only
// settings-adjacent GET endpoint confirmed to exist on the backend) plus a
// deep-link to the web dashboard for anything that requires onboarding or
// changing payout details, per PRD §22 ("Payments screen is read + deep-link
// to web onboarding; no Mollie flow in-app").
//
// Owner-only: gated client-side via `me.can.payments_manage` (contract §4);
// the Mollie endpoint itself only resolves for `restaurants.user_id =
// auth.uid()`, so the server is the real authority regardless.

import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Card, EmptyState, ErrorState } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useCan } from '@/hooks/useMe';
import { useTheme } from '@/hooks/use-theme';
import { useMollieStatus } from '@/hooks/useMollieStatus';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { useMeStore } from '@/state/meStore';
import { useT } from '@/i18n';
import { formatDateIn } from '@/lib/time/restaurantTime';
import { errorMessage } from '@/lib/apiErrors';
import { openWebsite, WEB_PATHS } from '@/lib/web';

function statusLabel(status: string, t: (k: string) => string): string {
  switch (status) {
    case 'verified':
      return t('payments_ui.verified');
    case 'pending':
      return t('payments_ui.pending');
    case 'not_started':
      return t('payments_ui.notStarted');
    default:
      return status;
  }
}

export function PaymentsSettingsScreen() {
  const { t } = useT();
  const canManage = useCan('payments_manage');
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);

  const me = useMeStore();

  // Without /me we don't know the role yet, so never claim "owner only".
  if (!me.data) {
    return (
      <View style={styles.body}>
        <Card padding="lg">
          {me.error ? (
            <ErrorState
              title={t('errors_detail.paymentStatus')}
              message={errorMessage(me.error, t)}
              onRetry={() => void me.load()}
            />
          ) : (
            <Text tone="secondary">{t('sheets.loadingMollie')}</Text>
          )}
        </Card>
      </View>
    );
  }

  if (!canManage) {
    return (
      <View style={styles.body}>
        <Card padding="lg">
          <EmptyState
            title={t("errors_detail.ownerOnly")}
            description={t("sheets.ownerOnlyDescription")}
          />
        </Card>
      </View>
    );
  }

  return <PaymentsStatus />;
}

function PaymentsStatus() {
  const { t } = useT();
  const { timeZone, locale } = useRestaurantTime();
  const { data, loading, error, refresh } = useMollieStatus();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);

  return (
    <View style={styles.body}>
      <Card padding="lg">
        {loading ? (
          <Text tone="secondary">{t("sheets.loadingMollie")}</Text>
        ) : error ? (
          <ErrorState
            title={t("errors_detail.paymentStatus")}
            message={errorMessage(error, t)}
            onRetry={refresh}
          />
        ) : data ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="overline" tone="muted">
              {t('payments_ui.status')}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor:
                    data.mollie_status === 'verified' ? semantic.tone.done.fg : semantic.tone.attention.bg,
                }}
              />
              <Text variant="h2" style={{ flexShrink: 1 }}>{statusLabel(data.mollie_status, t)}</Text>
            </View>
            {data.mollie_verified_at ? (
              <Text tone="secondary" variant="caption">
                {t('payments_ui.verifiedOn', { date: formatDateIn(data.mollie_verified_at, timeZone, locale, 'short') })}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text tone="secondary">{t("inline_text.noPaymentStatus")}</Text>
        )}
      </Card>

      <Card padding="lg" style={{ marginTop: spacing.md }}>
        <Text tone="secondary">
          {t('payments_ui.readOnly')}
        </Text>
        <Button
          label={t("settings_fields.openPaymentsOnWeb")}
          icon="external"
          variant="secondary"
          onPress={() => openWebsite(WEB_PATHS.payments, locale)}
          style={{ marginTop: spacing.base }}
          fullWidth
        />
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
});
