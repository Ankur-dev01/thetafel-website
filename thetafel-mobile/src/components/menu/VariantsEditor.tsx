import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Sheet } from '@/components/composite';
import { Button, IconButton, Input, Text } from '@/components/primitives';
import { fontFamily, palette, spacing } from '@/design-system';
import { formatEuros } from '@/lib/format';
import type { MenuItemVariant, VariantPatch } from '@/lib/menu/types';
import { useT } from '@/i18n';
import {
  MAX_PRICE_DELTA_CENTS,
  MAX_VARIANT_NAME_LENGTH,
  normalizeVariantPatch,
  validateVariantPatch,
} from '@/lib/menu/validation';

type Props = {
  variants: MenuItemVariant[];
  disabled?: boolean;
  onCreate: (patch: VariantPatch) => Promise<{ ok: boolean }>;
  onUpdate: (id: string, patch: VariantPatch) => Promise<{ ok: boolean }>;
  onDelete: (id: string) => Promise<{ ok: boolean }>;
};

export function VariantsEditor({
  variants,
  disabled,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const { t } = useT();
  const [editing, setEditing] = useState<MenuItemVariant | 'new' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(patch: VariantPatch) {
    setSubmitting(true);
    const result =
      editing && editing !== 'new'
        ? await onUpdate(editing.id, patch)
        : await onCreate(patch);
    setSubmitting(false);
    if (result.ok) setEditing(null);
  }

  async function handleDelete(id: string) {
    setSubmitting(true);
    const result = await onDelete(id);
    setSubmitting(false);
    if (result.ok) setEditing(null);
  }

  return (
    <View style={{ gap: spacing.md }}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text variant="overline" tone="muted">
            VARIANTS
          </Text>
          <Text tone="muted" variant="caption">
            Dutch-only names — the backend has no English column here.
          </Text>
        </View>
        <Button
          label={t("misc_fields.addVariant")}
          variant="secondary"
          size="sm"
          onPress={() => setEditing('new')}
          disabled={disabled}
        />
      </View>

      {variants.length === 0 ? (
        <Card>
          <Text tone="secondary" variant="caption" style={{ textAlign: 'center' }}>
            No variants yet. Add one to offer size / discount options.
          </Text>
        </Card>
      ) : (
        variants.map((v) => (
          <Card key={v.id} padding="md">
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {v.name_nl}
                </Text>
                <Text
                  tone={v.price_delta_cents >= 0 ? 'primary' : 'accent'}
                  variant="caption">
                  {v.price_delta_cents >= 0 ? '+' : '−'}
                  {formatEuros(Math.abs(v.price_delta_cents))}
                </Text>
              </View>
              <IconButton
                accessibilityLabel={t("a11y_labels.editVariant")}
                onPress={() => setEditing(v)}
                disabled={disabled}>
                <Text style={styles.editGlyph}>✎</Text>
              </IconButton>
            </View>
          </Card>
        ))
      )}

      <VariantEditSheet
        visible={editing !== null}
        initial={editing && editing !== 'new' ? editing : null}
        submitting={submitting}
        onDismiss={() => (submitting ? undefined : setEditing(null))}
        onSubmit={handleSubmit}
        onDelete={
          editing && editing !== 'new'
            ? () => handleDelete(editing.id)
            : undefined
        }
      />
    </View>
  );
}

function VariantEditSheet({
  visible,
  initial,
  submitting,
  onDismiss,
  onSubmit,
  onDelete,
}: {
  visible: boolean;
  initial: MenuItemVariant | null;
  submitting: boolean;
  onDismiss: () => void;
  onSubmit: (patch: VariantPatch) => Promise<void> | void;
  onDelete?: () => Promise<void> | void;
}) {
  const { t } = useT();
  const [nameNl, setNameNl] = useState('');
  const [deltaEuros, setDeltaEuros] = useState('');
  const [touched, setTouched] = useState(false);

  // Reset when opening.
  useEffectSync(visible, () => {
    setNameNl(initial?.name_nl ?? '');
    setDeltaEuros(
      initial ? formatCentsForInput(initial.price_delta_cents) : '',
    );
    setTouched(false);
  });

  const parsedDeltaCents = parseCentsInput(deltaEuros);
  const patch: VariantPatch = normalizeVariantPatch({
    name_nl: nameNl,
    price_delta_cents: parsedDeltaCents ?? 0,
  });
  const errors = validateVariantPatch(patch);
  const invalidDelta = parsedDeltaCents == null && deltaEuros.trim().length > 0;
  const errorFor = (field: string) =>
    touched ? errors.find((e) => e.field === field)?.code : undefined;

  const canSubmit =
    errors.length === 0 && !invalidDelta && parsedDeltaCents !== null && !submitting;

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={initial ? 'Edit variant' : 'New variant'}
      dismissible={!submitting}>
      <View style={{ gap: spacing.md }}>
        <Input
          label={`Dutch name (required, max ${MAX_VARIANT_NAME_LENGTH})`}
          placeholder={t("misc_fields.variantExample")}
          value={nameNl}
          onChangeText={(t) => setNameNl(t.slice(0, MAX_VARIANT_NAME_LENGTH))}
          editable={!submitting}
          error={
            errorFor('name_nl') === 'variant_name_required'
              ? 'Name is required.'
              : errorFor('name_nl') === 'variant_name_too_long'
                ? `Max ${MAX_VARIANT_NAME_LENGTH} characters.`
                : undefined
          }
        />
        <Input
          label={t("menu_fields.priceDelta")}
          placeholder="1.50 or -2.00"
          value={deltaEuros}
          onChangeText={setDeltaEuros}
          keyboardType="numbers-and-punctuation"
          autoCapitalize="none"
          editable={!submitting}
          error={
            touched && invalidDelta
              ? 'Enter a number like 1.50 or -2.00.'
              : errorFor('price_delta_cents') === 'price_delta_too_extreme'
                ? `Delta must be within ± €${(MAX_PRICE_DELTA_CENTS / 100).toFixed(2)}.`
                : undefined
          }
        />
        <View style={styles.actions}>
          {onDelete ? (
            <Button
              label={t("labels.delete")}
              variant="destructive"
              onPress={onDelete}
              disabled={submitting}
              style={{ flex: 1 }}
            />
          ) : (
            <Button
              label={t("common.cancel")}
              variant="ghost"
              onPress={onDismiss}
              disabled={submitting}
              style={{ flex: 1 }}
            />
          )}
          <Button
            label={submitting ? 'Saving…' : initial ? 'Save' : 'Add'}
            onPress={() => {
              setTouched(true);
              if (canSubmit) void onSubmit(patch);
            }}
            loading={submitting}
            disabled={!canSubmit}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Sheet>
  );
}

// Fires `run` once each time `trigger` flips from false to true. Lives in
// a plain useEffect so refs aren't accessed during render.
function useEffectSync(trigger: boolean, run: () => void) {
  useEffect(() => {
    if (trigger) run();
    // The run callback captures the latest props/state by closure; we
    // only want to re-fire on the open/close edge, not whenever `run`
    // identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);
}

function formatCentsForInput(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${(abs / 100).toFixed(2)}`;
}

function parseCentsInput(v: string): number | null {
  const trimmed = v.trim().replace(',', '.');
  if (trimmed.length === 0) return 0;
  const match = /^-?\d{1,4}(?:\.\d{1,2})?$/.exec(trimmed);
  if (!match) return null;
  const n = parseFloat(trimmed);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100);
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  editGlyph: {
    fontSize: 16,
    color: palette.earth,
    fontFamily: fontFamily.bodyMedium,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});

// `semantic` was imported here as a placeholder; dropped in P0-7c.
