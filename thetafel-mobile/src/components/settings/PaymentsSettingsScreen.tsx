// Phase 12 · Payments settings.
//
// Read-only Mollie status (GET /api/v1/restaurants/mollie/status — the only
// settings-adjacent GET endpoint confirmed to exist on the backend) plus a
// deep-link to the web dashboard for anything that requires onboarding or
// changing payout details, per PRD §22 ("Payments screen is read + deep-link
// to web onboarding; no Mollie flow in-app").
//
// Owner-gated: the endpoint itself only resolves a restaurant for
// `restaurants.user_id = auth.uid()` (no staff join), matching PRD §6/§22.
// Role is resolved the same way OrderDetailScreen does it — via
// `getHealth().staff_role` — since there's no shared role hook in the
// codebase yet.

import { Linking, StyleSheet, View } from 'react-native';
import { useEffect, useState } from 'react';

import { getHealth } from '@/api';
import { Card, EmptyState, ErrorState } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { semantic, spacing } from '@/design-system';
import { useMollieStatus } from '@/hooks/useMollieStatus';

const WEB_PAYMENTS_SETTINGS_URL = 'https://thetafel.nl/dashboard/settings/payments';

type Role = 'owner' | 'staff' | null;

function useStaffRole(): { role: Role; resolved: boolean } {
  const [role, setRole] = useState<Role>(null);
  const [resolved, setResolved] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((res) => {
        if (cancelled) return;
        const r = res?.staff_role;
        if (r === 'owner' || r === 'staff') setRole(r);
      })
      .catch(() => {
        // Silent — server-side auth is the real gate; this only drives
        // which UI we show while a session is being resolved.
      })
      .finally(() => {
        if (!cancelled) setResolved(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return { role, resolved };
}

function statusLabel(status: string): string {
  switch (status) {
    case 'verified':
      return 'Verified — payouts active';
    case 'pending':
      return 'Pending verification';
    case 'not_started':
      return 'Not started';
    default:
      return status;
  }
}

export function PaymentsSettingsScreen() {
  const { role, resolved } = useStaffRole();
  const { data, loading, error, refresh } = useMollieStatus();

  if (resolved && role === 'staff') {
    return (
      <View style={styles.body}>
        <Card padding="lg">
          <EmptyState
            title="Owner only"
            description="Payments settings are only visible to the restaurant owner on both web and mobile."
          />
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.body}>
      <Card padding="lg">
        {loading ? (
          <Text tone="secondary">Loading Mollie status…</Text>
        ) : error ? (
          <ErrorState
            title="Couldn't load payment status"
            message={error.message}
            onRetry={refresh}
          />
        ) : data ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="overline" tone="muted">
              MOLLIE STATUS
            </Text>
            <Text variant="h2">{statusLabel(data.mollie_status)}</Text>
            {data.mollie_verified_at ? (
              <Text tone="secondary" variant="caption">
                Verified {new Date(data.mollie_verified_at).toLocaleDateString()}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text tone="secondary">No payment status available.</Text>
        )}
      </Card>

      <Card padding="lg" style={{ marginTop: spacing.md }}>
        <Text tone="secondary">
          Onboarding, payout account changes and Mollie enrollment stay on the
          web dashboard — this screen is read-only.
        </Text>
        <Button
          label="Open payments settings on web"
          variant="secondary"
          onPress={() => Linking.openURL(WEB_PAYMENTS_SETTINGS_URL)}
          style={{ marginTop: spacing.base }}
          fullWidth
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: spacing.lg,
    backgroundColor: semantic.bg.default,
    flexGrow: 1,
  },
});
