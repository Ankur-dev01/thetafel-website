// Internal design-system preview. Not a production surface.
// Renders every Phase 2 component in each documented state.

import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientBackdrop, Logo } from '@/components/brand';
import {
  Avatar,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  ListRow,
  PressableCard,
  Sheet,
  Skeleton,
  SkeletonListRow,
  ToastProvider,
  useToast,
} from '@/components/composite';
import {
  Badge,
  Button,
  Checkbox,
  IconButton,
  Input,
  Select,
  StatusChip,
  Tabs,
  Text,
  Toggle,
  type Status,
} from '@/components/primitives';
import { palette, semantic, spacing } from '@/design-system';

const STATUSES: Status[] = [
  'pending',
  'confirmed',
  'seated',
  'in-progress',
  'ready',
  'completed',
  'closed',
  'cancelled',
  'no-show',
];

const TAB_ITEMS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'Month' },
] as const;

const SELECT_OPTIONS = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending', label: 'Pending' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

export default function CatalogScreen() {
  return (
    <ToastProvider>
      <CatalogInner />
    </ToastProvider>
  );
}

function CatalogInner() {
  const toast = useToast();
  const [text, setText] = useState('');
  const [errText, setErrText] = useState('bad@');
  const [toggle, setToggle] = useState(true);
  const [check, setCheck] = useState<boolean | 'indeterminate'>(true);
  const [check2, setCheck2] = useState<boolean | 'indeterminate'>('indeterminate');
  const [tab, setTab] = useState<(typeof TAB_ITEMS)[number]['value']>('today');
  const [selected, setSelected] = useState<string | null>('pending');
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [destructive, setDestructive] = useState(false);

  return (
    <View style={styles.root}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <SafeAreaView edges={['top']} style={{ gap: spacing.xl }}>
          <Section title="Brand · Hero">
            <View style={styles.hero}>
              <GradientBackdrop variant="heroCinematic" />
              <View style={{ padding: spacing.xl, gap: spacing.md }}>
                <Text variant="overline" tone="accent">
                  THE TAFEL · MOBILE
                </Text>
                <Text variant="displayL" tone="inverse">
                  Run the shift from anywhere on the floor.
                </Text>
                <Text tone="inverse" style={{ opacity: 0.85 }}>
                  Design-system preview · Phase 2
                </Text>
                <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm }}>
                  <Button label="Primary" onPress={() => toast.show('Primary tapped', 'success')} />
                  <Button label="Ghost" variant="ghost" onPress={() => {}} />
                </View>
              </View>
            </View>
          </Section>

          <Section title="Brand · Logo">
            <Card style={styles.cardRow}>
              <Logo tone="earth" size={32} />
              <Logo tone="amber" size={28} />
            </Card>
            <Card variant="dark" style={styles.cardRow}>
              <Logo tone="cream" size={32} />
            </Card>
          </Section>

          <Section title="Typography">
            <Card>
              <Text variant="displayXL">Display XL</Text>
              <Text variant="displayL">Display L</Text>
              <Text variant="h1">Heading 1</Text>
              <Text variant="h2">Heading 2</Text>
              <Text variant="h3">Heading 3</Text>
              <Text variant="body">Body — Jost 15/22</Text>
              <Text variant="bodyStrong">Body strong</Text>
              <Text variant="caption" tone="secondary">
                Caption
              </Text>
              <Text variant="overline" tone="accent">
                Overline / label
              </Text>
            </Card>
          </Section>

          <Section title="Buttons">
            <Card>
              <View style={styles.stack}>
                <Button label="Primary" onPress={() => {}} />
                <Button label="Primary loading" loading onPress={() => {}} />
                <Button label="Primary disabled" disabled onPress={() => {}} />
                <Button label="Secondary" variant="secondary" onPress={() => {}} />
                <Button label="Ghost" variant="ghost" onPress={() => {}} />
                <Button label="Destructive" variant="destructive" onPress={() => {}} />
                <Button label="Rect small" size="sm" shape="rect" onPress={() => {}} />
                <Button label="Large full-width" size="lg" fullWidth onPress={() => {}} />
              </View>
            </Card>
          </Section>

          <Section title="Icon buttons · Badges · Status chips">
            <Card>
              <View style={styles.row}>
                <IconButton accessibilityLabel="Menu">
                  <Text style={{ fontSize: 18 }}>≡</Text>
                </IconButton>
                <IconButton variant="filled" accessibilityLabel="More">
                  <Text style={{ fontSize: 18 }}>⋯</Text>
                </IconButton>
                <IconButton variant="ghost" accessibilityLabel="Close" disabled>
                  <Text style={{ fontSize: 18 }}>×</Text>
                </IconButton>
                <View style={{ width: 44, height: 44, alignItems: 'flex-end' }}>
                  <Badge count={3} />
                </View>
                <View style={{ width: 44, height: 44, alignItems: 'flex-end' }}>
                  <Badge count={128} tone="danger" />
                </View>
                <Badge dot tone="success" />
              </View>
              <View style={[styles.wrap, { marginTop: spacing.base }]}>
                {STATUSES.map((s) => (
                  <StatusChip key={s} status={s} />
                ))}
              </View>
            </Card>
          </Section>

          <Section title="Forms">
            <Card>
              <View style={styles.stack}>
                <Input
                  label="Guest name"
                  placeholder="Jane Doe"
                  value={text}
                  onChangeText={setText}
                  hint="As it appears on the reservation"
                />
                <Input
                  label="Email"
                  value={errText}
                  onChangeText={setErrText}
                  error="Enter a valid email address"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Input label="Disabled" value="—" editable={false} />
                <Select
                  label="Booking status"
                  options={SELECT_OPTIONS}
                  value={selected}
                  onChange={setSelected}
                />
                <View style={styles.row}>
                  <Toggle value={toggle} onValueChange={setToggle} accessibilityLabel="Enable ordering" />
                  <Text>Toggle · {toggle ? 'on' : 'off'}</Text>
                </View>
                <Checkbox value={check} onValueChange={setCheck} label="Accept house rules" />
                <Checkbox
                  value={check2}
                  onValueChange={(next) => setCheck2(next)}
                  label="Indeterminate example"
                />
                <Checkbox value={false} disabled onValueChange={() => {}} label="Disabled" />
              </View>
            </Card>
          </Section>

          <Section title="Tabs">
            <Tabs items={TAB_ITEMS} value={tab} onChange={setTab} />
          </Section>

          <Section title="Cards">
            <Card>
              <Text variant="h3">Default card</Text>
              <Text tone="secondary" style={{ marginTop: spacing.xs }}>
                Elevated warm shadow, 20px radius.
              </Text>
            </Card>
            <PressableCard onPress={() => toast.show('Card pressed', 'info')}>
              <Text variant="h3">Pressable card</Text>
              <Text tone="secondary" style={{ marginTop: spacing.xs }}>
                Tap for feedback.
              </Text>
            </PressableCard>
            <Card variant="dark">
              <Text variant="h3" tone="inverse">
                Dark card
              </Text>
              <Text tone="inverse" style={{ opacity: 0.7, marginTop: spacing.xs }}>
                Night surface, cream text.
              </Text>
            </Card>
            <Card variant="flat">
              <Text variant="h3">Flat card</Text>
              <Text tone="secondary" style={{ marginTop: spacing.xs }}>
                Border-only.
              </Text>
            </Card>
          </Section>

          <Section title="List rows · Avatars">
            <Card padding="none">
              <ListRow
                leading={<Avatar name="Aryyan Rathore" tone="amber" />}
                title="Aryyan Rathore"
                subtitle="Reservation · 19:30 · Party of 4"
                trailing={<StatusChip status="confirmed" />}
                onPress={() => {}}
              />
              <View style={styles.divider} />
              <ListRow
                leading={<Avatar name="Merel Jansen" tone="stone" />}
                title="Merel Jansen"
                subtitle="Walk-in · 20:15 · Party of 2"
                meta="12 min"
                trailing={<StatusChip status="pending" />}
                onPress={() => {}}
              />
              <View style={styles.divider} />
              <ListRow
                leading={<Avatar name="Table 7" tone="earth" size="lg" />}
                title="Table 7 · zone A"
                subtitle="Tab open · €82.50"
                trailing={<StatusChip status="in-progress" />}
              />
            </Card>
          </Section>

          <Section title="Skeleton · Loading">
            <Card padding="none">
              <SkeletonListRow />
              <View style={styles.divider} />
              <SkeletonListRow />
              <View style={styles.divider} />
              <View style={{ padding: spacing.base, gap: spacing.sm }}>
                <Skeleton width="80%" height={22} />
                <Skeleton width="50%" height={14} />
                <Skeleton width="30%" height={14} />
              </View>
            </Card>
          </Section>

          <Section title="Empty · Error states">
            <Card>
              <EmptyState
                title="No bookings today"
                description="When guests book, they'll appear here."
                actionLabel="Add walk-in"
                onAction={() => toast.show('Walk-in flow (mock)', 'info')}
              />
            </Card>
            <Card>
              <ErrorState onRetry={() => toast.show('Retrying…', 'info')} />
            </Card>
            <Card>
              <ErrorState variant="offline" onRetry={() => {}} />
            </Card>
          </Section>

          <Section title="Sheet · Dialog · Toast">
            <Card>
              <View style={styles.stack}>
                <Button label="Open sheet" onPress={() => setSheet(true)} />
                <Button label="Open confirm dialog" variant="secondary" onPress={() => setDialog(true)} />
                <Button
                  label="Open destructive dialog"
                  variant="destructive"
                  onPress={() => setDestructive(true)}
                />
                <Button
                  label="Show success toast"
                  variant="ghost"
                  onPress={() => toast.show('Booking confirmed', 'success')}
                />
                <Button
                  label="Show error toast"
                  variant="ghost"
                  onPress={() => toast.show('Something went wrong', 'error')}
                />
              </View>
            </Card>
          </Section>

          <View style={{ height: spacing.huge }} />
        </SafeAreaView>
      </ScrollView>

      <Sheet
        visible={sheet}
        onDismiss={() => setSheet(false)}
        title="Confirm booking"
        subtitle="Party of 4 · 19:30">
        <View style={styles.stack}>
          <Text tone="secondary">
            The guest will receive a confirmation email in Dutch and English.
          </Text>
          <Button
            label="Accept booking"
            onPress={() => {
              setSheet(false);
              toast.show('Booking accepted', 'success');
            }}
          />
          <Button label="Cancel" variant="ghost" onPress={() => setSheet(false)} />
        </View>
      </Sheet>

      <Dialog
        visible={dialog}
        variant="confirm"
        title="Pause service?"
        message="Guests won't be able to book or order until you resume."
        confirmLabel="Pause"
        cancelLabel="Not now"
        onConfirm={() => {
          setDialog(false);
          toast.show('Service paused', 'info');
        }}
        onDismiss={() => setDialog(false)}
      />

      <Dialog
        visible={destructive}
        variant="destructive"
        title="Cancel booking?"
        message="This cannot be undone. The guest will be notified."
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        onConfirm={() => {
          setDestructive(false);
          toast.show('Booking cancelled', 'error');
        }}
        onDismiss={() => setDestructive(false)}
      />
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <Text variant="overline" tone="muted" style={{ paddingHorizontal: spacing.xs }}>
        {title}
      </Text>
      <View style={{ gap: spacing.md }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  hero: {
    overflow: 'hidden',
    borderRadius: 20,
    minHeight: 260,
    justifyContent: 'flex-end',
    backgroundColor: palette.night,
  },
  cardRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'center',
  },
  stack: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: semantic.border.default,
    marginHorizontal: spacing.base,
  },
});
