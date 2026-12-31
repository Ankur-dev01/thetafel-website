import { useLocalSearchParams } from 'expo-router';
import { useMemo, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Card, ErrorState, useToast } from '@/components/composite';
import { Badge, Button, Input, Text, Toggle } from '@/components/primitives';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { GUEST_NOTE_MAX, type GuestDetail, type GuestHistoryItem } from '@/api/guests';
import { useGuestDetail } from '@/hooks/useGuestDetail';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { formatEuros } from '@/lib/format';
import { useT } from '@/i18n';
import { errorMessage } from '@/lib/apiErrors';
import { BOOKING_STATUS_LABELS } from '@/lib/bookings/types';
import { ORDER_STATUS_LABELS } from '@/lib/orders/types';
import { currentRestaurantTimeZone } from '@/hooks/useRestaurantTime';
import { civilDateIn } from '@/lib/time/restaurantTime';

export function GuestDetailScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useGuestDetail(id);
  const toast = useToast();
  const { t } = useT();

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
            title={notFound ? t('guest_detail.notFound') : t('guest_detail.loadError')}
            message={
              notFound
                ? t('guest_detail.notFoundBody')
                : t('guest_detail.loadErrorBody')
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
      // Without this the first tap on Save only closes the keyboard.
      keyboardShouldPersistTaps="handled"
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
            toast.show(res.data ? t('guest_detail.noteSaved') : t('guest_detail.noteCleared'), 'success');
          } else {
            toast.show(errorMessage(res.error, t, 'guest_detail.noteFailed'), 'error');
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
            toast.show(res.data ? t('guest_detail.vipOn') : t('guest_detail.vipOff'), 'success');
            return true;
          }
          // 402 = upgrade_required on the website. We also handle 403 / other.
          if (res.error.status === 402) {
            toast.show(
              t('guest_detail.vipPremium'),
              'info',
            );
          } else if (res.error.kind === 'FORBIDDEN') {
            toast.show(
              t('guest_detail.vipRole'),
              'info',
            );
          } else {
            toast.show(errorMessage(res.error, t, 'guest_detail.vipFailed'), 'error');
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
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text variant="h1" style={styles.name}>
          {data.name || t('guest_detail.unnamed')}
        </Text>
        {data.vip ? <Badge label={t("guests_fields.vip")} tone="accent" /> : null}
      </View>
      <Text tone="muted" style={{ marginTop: spacing.xs }}>
        {t('guest_detail.customerSince', { date: formatCivil(data.customerSince) })}
      </Text>
    </View>
  );
}

function ContactCard({ data }: { data: GuestDetail }) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <Card>
      <Text variant="h3" style={styles.cardTitle}>
        {t('guest_detail.contact')}
      </Text>
      <Row label={t("misc_fields.guestEmail")} value={data.email ?? '—'} />
      <Row label={t("bookings_fields.phone")} value={data.phone ?? '—'} />
      <Row
        label={t("guests_fields.marketing")}
        value={
          data.marketingConsent
            ? data.marketingConsentAt
              ? t('guest_detail.optInSince', { date: formatCivil(data.marketingConsentAt) })
              : t('guest_detail.optIn')
            : t('guest_detail.noConsent')
        }
      />
    </Card>
  );
}

function KpiCard({ data }: { data: GuestDetail }) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <Card>
      <Text variant="h3" style={styles.cardTitle}>
        {t('guest_detail.activity')}
      </Text>
      <Row label={t("guests_fields.visits")} value={String(data.visits)} />
      <Row
        label={t("guests_fields.lastVisit")}
        value={data.lastVisit ? formatCivil(data.lastVisit) : '—'}
      />
      <Row label={t("guests_fields.totalSpend")} value={formatEuros(data.spend.totalCents)} />
      <Row label={t("today_labels.ofWhichOrders")} value={formatEuros(data.spend.ordersCents)} />
      <Row label={t("today_labels.ofWhichKeptDeposits")} value={formatEuros(data.spend.depositsCents)} />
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
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const [draft, setDraft] = useState(note ?? '');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    // Sync incoming server note into the draft only when the user hasn't
    // started editing. This preserves in-progress typing across refetches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!dirty) setDraft(note ?? '');
  }, [note, dirty]);

  // Leaving with an unsaved note used to lose it without a word.
  useUnsavedChangesGuard(dirty && draft !== (note ?? ''));

  const over = draft.length > GUEST_NOTE_MAX;
  const empty = draft.trim().length === 0;

  return (
    <Card>
      <Text variant="h3" style={styles.cardTitle}>
        {t('guest_detail.privateNote')}
      </Text>
      <Text tone="muted" style={styles.cardHint}>
        {t('guest_detail.privateNoteHelp', { max: GUEST_NOTE_MAX })}
      </Text>
      <Input
        multiline
        numberOfLines={4}
        value={draft}
        onChangeText={(t) => {
          setDraft(t);
          setDirty(true);
        }}
        placeholder={t("misc_fields.guestNoteHint")}
        error={over ? `${draft.length}/${GUEST_NOTE_MAX}` : undefined}
        containerStyle={{ marginTop: spacing.sm }}
      />
      <View style={styles.noteFooter}>
        <Text tone="muted" style={{ fontSize: 12 }}>
          {updatedAt ? t('guest_detail.updated', { date: formatCivil(updatedAt) }) : t('guest_detail.notSaved')}
        </Text>
        <View style={styles.noteActions}>
          {!empty || note ? (
            <Button
              variant="ghost"
              label={t("labels.clear")}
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
            label={saving ? t('guest_detail.saving') : t('guest_detail.saveNote')}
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
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  return (
    <Card>
      <View style={styles.vipRow}>
        <View style={{ flex: 1 }}>
          <Text variant="h3" style={styles.cardTitle}>
            {t('guest_detail.vip')}
          </Text>
          <Text tone="muted" style={styles.cardHint}>
            {t('guest_detail.vipHelp')}
          </Text>
        </View>
        <Toggle
          value={vip}
          disabled={pending}
          onValueChange={async (next) => {
            await onToggle(next);
          }}
          accessibilityLabel={t("a11y_labels.vipToggle")}
        />
      </View>
    </Card>
  );
}

function HistoryCard({ history }: { history: GuestHistoryItem[] }) {
  const { t, i18n } = useT();
  const lang: 'nl' | 'en' = i18n.language?.startsWith('en') ? 'en' : 'nl';
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <Card>
      <Text variant="h3" style={styles.cardTitle}>
        {t('guest_detail.history')}
      </Text>
      {history.length === 0 ? (
        <Text tone="muted">{t("inline_text.noBookingsOrOrders")}</Text>
      ) : (
        history.map((item, i) => (
          <View
            key={`${item.kind}-${item.id}`}
            style={[styles.historyRow, i > 0 && styles.historyRowBorder]}>
            <View style={styles.historyMain}>
              <Text style={styles.historyRef}>
                {item.kind === 'booking'
                  ? t('guest_detail.historyBooking')
                  : item.orderType === 'qr'
                    ? t('guest_detail.historyQrOrder')
                    : t('guest_detail.historyTakeaway')}
                {' · '}
                {item.ref}
              </Text>
              <Text tone="muted" style={styles.historyMeta}>
                {formatCivil(item.date)} · {statusLabel(item.kind, item.status, lang)}
                {item.kind === 'booking' ? ` · ${t('guest_detail.historyParty', { count: item.partySize })}` : ''}
                {item.kind === 'order'
                  ? ` · ${item.paid ? t('order_labels.payment.paid') : t('order_labels.payment.unpaid')}`
                  : ''}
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
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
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
  // A timestamp is shown on the RESTAURANT's calendar; a bare date as-is.
  const day = iso.length > 10 ? civilDateIn(iso, currentRestaurantTimeZone()) : iso.slice(0, 10);
  const [y, m, d] = day.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

// Booking and order statuses in the app language, from the shared label
// maps. An unknown status falls back to the raw value without underscores.
function statusLabel(kind: 'booking' | 'order', s: string, lang: 'nl' | 'en'): string {
  const map = (kind === 'booking' ? BOOKING_STATUS_LABELS : ORDER_STATUS_LABELS) as Record<
    string,
    { nl: string; en: string }
  >;
  return map[s]?.[lang] ?? s.replace(/_/g, ' ');
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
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
    // The date and two buttons don't fit on one line on a normal phone.
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  noteActions: {
    flexDirection: 'row',
    marginLeft: 'auto',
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
    borderTopColor: semantic.border.default,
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
