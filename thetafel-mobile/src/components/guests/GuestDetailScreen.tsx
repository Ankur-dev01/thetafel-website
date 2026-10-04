import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { TafelApiError } from '@/api';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Badge, Button, Input, Text, Toggle } from '@/components/primitives';
import { palette, semantic, spacing } from '@/design-system';
import { GUEST_NOTE_MAX, type GuestDetail, type GuestHistoryItem } from '@/api/guests';
import { useGuestDetail } from '@/hooks/useGuestDetail';
import { formatEuros } from '@/lib/format';

export function GuestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useGuestDetail(id);
  const toast = useToast();

  if (detail.loading && !detail.data) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={palette.amber} />
      </View>
    );
  }

  if (detail.error) {
    const notFound = detail.error.kind === 'NOT_FOUND';
    return (
      <View style={styles.body}>
        <Card>
          <ErrorState
            title={notFound ? 'Guest not found' : 'Could not load guest'}
            message={
              notFound
                ? 'This guest has no bookings or orders at your restaurant, or they have been anonymised.'
                : 'The guest details couldn’t load. Pull to refresh or try again.'
            }
            onRetry={notFound ? undefined : detail.refresh}
          />
        </Card>
      </View>
    );
  }

  if (!detail.data) return null;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={detail.refreshing}
          onRefresh={detail.refresh}
          tintColor={palette.amber}
        />
      }>
      <HeaderBlock data={detail.data} />
      <ContactCard data={detail.data} />
      <KpiCard data={detail.data} />
      <NoteCard
        note={detail.data.note}
        updatedAt={detail.data.noteUpdatedAt}
        saving={detail.savingNote}
        onSave={async (text) => {
          const res = await detail.saveNote(text);
          if (res.ok) {
            toast.show(res.data ? 'Note saved' : 'Note cleared', 'success');
          } else {
            toast.show(messageForError(res.error, 'Could not save note'), 'error');
          }
          return res.ok;
        }}
      />
      <VipCard
        vip={detail.data.vip}
        pending={detail.togglingVip}
        onToggle={async (next) => {
          const res = await detail.toggleVip(next);
          if (res.ok) {
            toast.show(res.data ? 'Marked as VIP' : 'VIP removed', 'success');
            return true;
          }
          // 402 = upgrade_required on the website. We also handle 403 / other.
          if (res.error.status === 402) {
            toast.show(
              'VIP is a Premium feature — upgrade your plan on the web dashboard.',
              'info',
            );
          } else if (res.error.kind === 'FORBIDDEN') {
            toast.show(
              'Only an owner or manager can mark a guest as VIP.',
              'info',
            );
          } else {
            toast.show(messageForError(res.error, 'Could not update VIP'), 'error');
          }
          return false;
        }}
      />
      <HistoryCard history={detail.data.history} />
    </ScrollView>
  );
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function HeaderBlock({ data }: { data: GuestDetail }) {
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text variant="h1" style={styles.name}>
          {data.name || 'Unnamed guest'}
        </Text>
        {data.vip ? <Badge label="VIP" tone="accent" /> : null}
      </View>
      <Text tone="muted" style={{ marginTop: spacing.xs }}>
        Customer since {formatCivil(data.customerSince)}
      </Text>
    </View>
  );
}

function ContactCard({ data }: { data: GuestDetail }) {
  return (
    <Card>
      <Text variant="h3" style={styles.cardTitle}>
        Contact
      </Text>
      <Row label="Email" value={data.email ?? '—'} />
      <Row label="Phone" value={data.phone ?? '—'} />
      <Row
        label="Marketing"
        value={
          data.marketingConsent
            ? data.marketingConsentAt
              ? `Opt-in · since ${formatCivil(data.marketingConsentAt)}`
              : 'Opt-in'
            : 'No consent'
        }
      />
    </Card>
  );
}

function KpiCard({ data }: { data: GuestDetail }) {
  return (
    <Card>
      <Text variant="h3" style={styles.cardTitle}>
        Activity
      </Text>
      <Row label="Visits" value={String(data.visits)} />
      <Row
        label="Last visit"
        value={data.lastVisit ? formatCivil(data.lastVisit) : '—'}
      />
      <Row label="Total spend" value={formatEuros(data.spend.totalCents)} />
      <Row label="Of which orders" value={formatEuros(data.spend.ordersCents)} />
      <Row label="Of which kept deposits" value={formatEuros(data.spend.depositsCents)} />
    </Card>
  );
}

function NoteCard({
  note,
  updatedAt,
  saving,
  onSave,
}: {
  note: string | null;
  updatedAt: string | null;
  saving: boolean;
  onSave: (text: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(note ?? '');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    // Sync incoming server note into the draft only when the user hasn't
    // started editing. This preserves in-progress typing across refetches.
    if (!dirty) setDraft(note ?? '');
  }, [note, dirty]);

  const over = draft.length > GUEST_NOTE_MAX;
  const empty = draft.trim().length === 0;

  return (
    <Card>
      <Text variant="h3" style={styles.cardTitle}>
        Private note
      </Text>
      <Text tone="muted" style={styles.cardHint}>
        Visible only to your restaurant staff. Max {GUEST_NOTE_MAX} characters.
      </Text>
      <Input
        multiline
        numberOfLines={4}
        value={draft}
        onChangeText={(t) => {
          setDraft(t);
          setDirty(true);
        }}
        placeholder="Dietary preferences, service notes, anniversaries…"
        error={over ? `${draft.length}/${GUEST_NOTE_MAX}` : undefined}
        containerStyle={{ marginTop: spacing.sm }}
      />
      <View style={styles.noteFooter}>
        <Text tone="muted" style={{ fontSize: 12 }}>
          {updatedAt ? `Updated ${formatCivil(updatedAt)}` : 'Not yet saved'}
        </Text>
        <View style={styles.noteActions}>
          {!empty || note ? (
            <Button
              variant="ghost"
              label="Clear"
              onPress={async () => {
                const ok = await onSave('');
                if (ok) {
                  setDraft('');
                  setDirty(false);
                }
              }}
              disabled={saving}
            />
          ) : null}
          <Button
            label={saving ? 'Saving…' : 'Save note'}
            onPress={async () => {
              const ok = await onSave(draft);
              if (ok) setDirty(false);
            }}
            loading={saving}
            disabled={over || !dirty}
          />
        </View>
      </View>
    </Card>
  );
}

function VipCard({
  vip,
  pending,
  onToggle,
}: {
  vip: boolean;
  pending: boolean;
  onToggle: (next: boolean) => Promise<boolean>;
}) {
  return (
    <Card>
      <View style={styles.vipRow}>
        <View style={{ flex: 1 }}>
          <Text variant="h3" style={styles.cardTitle}>
            VIP
          </Text>
          <Text tone="muted" style={styles.cardHint}>
            Mark regulars for extra attention. Requires the Premium plan.
          </Text>
        </View>
        <Toggle
          value={vip}
          disabled={pending}
          onValueChange={async (next) => {
            await onToggle(next);
          }}
          accessibilityLabel="VIP toggle"
        />
      </View>
    </Card>
  );
}

function HistoryCard({ history }: { history: GuestHistoryItem[] }) {
  return (
    <Card>
      <Text variant="h3" style={styles.cardTitle}>
        History
      </Text>
      {history.length === 0 ? (
        <Text tone="muted">No bookings or orders yet.</Text>
      ) : (
        history.map((item, i) => (
          <View
            key={`${item.kind}-${item.id}`}
            style={[styles.historyRow, i > 0 && styles.historyRowBorder]}>
            <View style={styles.historyMain}>
              <Text style={styles.historyRef}>
                {item.kind === 'booking' ? 'Booking' : item.orderType === 'qr' ? 'QR order' : 'Takeaway'}
                {' · '}
                {item.ref}
              </Text>
              <Text tone="muted" style={styles.historyMeta}>
                {formatCivil(item.date)} · {prettyStatus(item.status)}
                {item.kind === 'booking' ? ` · party of ${item.partySize}` : ''}
                {item.kind === 'order' ? ` · ${item.paid ? 'paid' : 'unpaid'}` : ''}
              </Text>
            </View>
            <Text style={styles.historyAmount}>
              {item.kind === 'order'
                ? formatEuros(item.totalCents)
                : item.depositKeptCents > 0
                  ? formatEuros(item.depositKeptCents)
                  : ''}
            </Text>
          </View>
        ))
      )}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.kvRow}>
      <Text tone="muted" style={styles.kvLabel}>
        {label}
      </Text>
      <Text style={styles.kvValue}>{value}</Text>
    </View>
  );
}

function formatCivil(iso: string): string {
  const day = iso.slice(0, 10);
  const [y, m, d] = day.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function prettyStatus(s: string): string {
  return s.replace(/_/g, ' ');
}

function messageForError(err: TafelApiError, fallback: string): string {
  if (err.kind === 'UNAUTHENTICATED') return 'Please sign in again.';
  if (err.kind === 'FORBIDDEN') return 'You don’t have permission for this action.';
  if (err.kind === 'RATE_LIMITED') return 'Too many requests — try again in a moment.';
  if (err.kind === 'NETWORK') return 'Network error. Check your connection.';
  return fallback;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: semantic.bg.default },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
  },
  header: {
    paddingBottom: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  name: {
    flex: 1,
  },
  cardTitle: {
    marginBottom: spacing.xs,
  },
  cardHint: {
    fontSize: 12,
    marginBottom: spacing.sm,
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    gap: spacing.md,
  },
  kvLabel: {
    width: 140,
    fontSize: 13,
  },
  kvValue: {
    flex: 1,
  },
  noteFooter: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  noteActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  vipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  historyRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.stoneLight,
  },
  historyMain: {
    flex: 1,
    gap: 2,
  },
  historyRef: {
    fontWeight: '600',
  },
  historyMeta: {
    fontSize: 12,
  },
  historyAmount: {
    fontVariant: ['tabular-nums'],
  },
});
