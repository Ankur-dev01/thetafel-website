// Phase 5A read-only verification probe.
//
// On mount, calls `/api/dashboard/health` then `/api/dashboard/today` via the
// mobile API client. Renders only:
//   - HTTP status
//   - ok / failed
//   - top-level response key names (no values)
//   - the friendly TafelApiError.kind on failure
//
// NEVER renders or logs: access tokens, refresh tokens, cookies, emails,
// guest data, order lines, or any value from the response body.
//
// Only mounts when __DEV__ so a production build never runs the probe.

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { getHealth, getToday, TafelApiError } from '@/api';
import { Card } from '@/components/composite';
import { StatusChip, Text } from '@/components/primitives';
import { spacing } from '@/design-system';

type ProbeState =
  | { kind: 'idle' }
  | { kind: 'running' }
  | { kind: 'ok'; status: number; topLevelKeys: string[] }
  | { kind: 'error'; status: number; errorKind: string; message: string };

function useProbe<T>(fn: () => Promise<T>): ProbeState {
  const [state, setState] = useState<ProbeState>({ kind: 'idle' });
  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'running' });
    fn()
      .then((res) => {
        if (cancelled) return;
        const topLevelKeys =
          res && typeof res === 'object' && !Array.isArray(res)
            ? Object.keys(res as Record<string, unknown>)
            : [];
        setState({ kind: 'ok', status: 200, topLevelKeys });
        // Non-sensitive line for Metro logs — shape only, no values.
        // eslint-disable-next-line no-console
        console.log(
          '[tafel/probe] OK · keys=[',
          topLevelKeys.join(', '),
          ']',
        );
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof TafelApiError) {
          setState({
            kind: 'error',
            status: err.status,
            errorKind: err.kind,
            message: err.message,
          });
          // eslint-disable-next-line no-console
          console.log(
            '[tafel/probe] FAIL · status=',
            err.status,
            'kind=',
            err.kind,
            'msg=',
            err.message,
          );
        } else {
          setState({
            kind: 'error',
            status: 0,
            errorKind: 'UNKNOWN',
            message: err instanceof Error ? err.message : String(err),
          });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return state;
}

export function ApiProbeCard() {
  if (!__DEV__) return null;

  return (
    <Card>
      <View style={styles.header}>
        <Text variant="overline" tone="muted">
          DEV · API PROBE
        </Text>
        <Text variant="caption" tone="muted">
          Phase 5A · read-only
        </Text>
      </View>
      <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
        Calls `/api/dashboard/health` and `/api/dashboard/today` with the
        current Supabase Bearer token. Values are redacted — only status and
        top-level key names are shown.
      </Text>
      <View style={styles.rows}>
        <ProbeRow label="GET /api/dashboard/health" state={useProbe(getHealth)} />
        <ProbeRow label="GET /api/dashboard/today" state={useProbe(getToday)} />
      </View>
    </Card>
  );
}

function ProbeRow({ label, state }: { label: string; state: ProbeState }) {
  return (
    <View style={styles.row}>
      <Text variant="caption" tone="secondary" style={{ flex: 1 }} numberOfLines={1}>
        {label}
      </Text>
      <ProbePill state={state} />
    </View>
  );
}

function ProbePill({ state }: { state: ProbeState }) {
  switch (state.kind) {
    case 'idle':
      return <StatusChip status="pending" label="idle" />;
    case 'running':
      return <StatusChip status="in-progress" label="running…" />;
    case 'ok':
      return (
        <View style={{ alignItems: 'flex-end' }}>
          <StatusChip status="ready" label={`OK · ${state.status}`} />
          <Text
            variant="caption"
            tone="muted"
            style={{ marginTop: 4, maxWidth: 240 }}
            numberOfLines={2}>
            keys: {state.topLevelKeys.length ? state.topLevelKeys.join(', ') : '—'}
          </Text>
        </View>
      );
    case 'error':
      return (
        <View style={{ alignItems: 'flex-end' }}>
          <StatusChip status="cancelled" label={`${state.errorKind} · ${state.status}`} />
          <Text
            variant="caption"
            tone="muted"
            style={{ marginTop: 4, maxWidth: 240, textAlign: 'right' }}
            numberOfLines={3}>
            {state.message}
          </Text>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rows: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    minHeight: 36,
  },
});
