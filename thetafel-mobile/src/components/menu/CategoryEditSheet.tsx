import { useMemo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/composite';
import { Button, Input, Text, Toggle } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import type { CategoryPatch, MenuCategory } from '@/lib/menu/types';
import {
  MAX_CATEGORY_NAME_LENGTH,
  normalizeCategoryPatch,
  validateCategoryPatch,
} from '@/lib/menu/validation';

type Props = {
  visible: boolean;
  initial: MenuCategory | null; // null → create
  submitting?: boolean;
  onDismiss: () => void;
  onSubmit: (patch: CategoryPatch) => Promise<void> | void;
};

export function CategoryEditSheet({
  visible,
  initial,
  submitting,
  onDismiss,
  onSubmit,
}: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const [nameNl, setNameNl] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [windowStart, setWindowStart] = useState('');
  const [windowEnd, setWindowEnd] = useState('');
  const [visibleTakeaway, setVisibleTakeaway] = useState(true);
  const [visibleQr, setVisibleQr] = useState(true);
  const [touched, setTouched] = useState(false);

  // Hydrate form inputs on the open edge from the current `initial`.
  useEffect(() => {
    if (!visible) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNameNl(initial?.name_nl ?? '');
    setNameEn(initial?.name_en ?? '');
    setWindowStart(initial?.window_start ?? '');
    setWindowEnd(initial?.window_end ?? '');
    setVisibleTakeaway(initial?.visible_takeaway ?? true);
    setVisibleQr(initial?.visible_qr ?? true);
    setTouched(false);
  }, [visible, initial]);

  const patch: CategoryPatch = normalizeCategoryPatch({
    name_nl: nameNl,
    name_en: nameEn || null,
    window_start: windowStart || null,
    window_end: windowEnd || null,
    visible_takeaway: visibleTakeaway,
    visible_qr: visibleQr,
  });
  const errors = validateCategoryPatch(patch);
  const errorFor = (field: string) =>
    touched ? errors.find((e) => e.field === field)?.code : undefined;

  const canSubmit = errors.length === 0 && !submitting;

  async function handleSubmit() {
    setTouched(true);
    if (errors.length > 0) return;
    await onSubmit(patch);
  }

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={initial ? t('menu_ui.editCategory') : t('menu_ui.newCategory')}
      size="full"
      dismissible={!submitting}>
      <View style={{ gap: spacing.md }}>
        <Input
          label={t('menu_form.nameNl', { max: MAX_CATEGORY_NAME_LENGTH })}
          placeholder={t('menu_ui.catNlPh')}
          value={nameNl}
          onChangeText={(t) => setNameNl(t.slice(0, MAX_CATEGORY_NAME_LENGTH))}
          editable={!submitting}
          error={
            errorFor('name_nl') === 'name_nl_required'
              ? t('menu_form.nameNlRequired')
              : errorFor('name_nl') === 'name_nl_too_long'
                ? t('menu_form.maxChars', { max: MAX_CATEGORY_NAME_LENGTH })
                : undefined
          }
        />
        <Input
          label={t('menu_form.nameEn', { max: MAX_CATEGORY_NAME_LENGTH })}
          placeholder={t('menu_ui.catEnPh')}
          value={nameEn}
          onChangeText={(t) => setNameEn(t.slice(0, MAX_CATEGORY_NAME_LENGTH))}
          editable={!submitting}
          error={
            errorFor('name_en') === 'name_en_too_long'
              ? t('menu_form.maxChars', { max: MAX_CATEGORY_NAME_LENGTH })
              : undefined
          }
        />

        <View style={styles.windowRow}>
          <Input
            label={t("settings_fields.windowStart")}
            placeholder="17:00"
            value={windowStart}
            onChangeText={setWindowStart}
            editable={!submitting}
            containerStyle={{ flex: 1 }}
            autoCapitalize="none"
          />
          <Input
            label={t("settings_fields.windowEnd")}
            placeholder="22:30"
            value={windowEnd}
            onChangeText={setWindowEnd}
            editable={!submitting}
            containerStyle={{ flex: 1 }}
            autoCapitalize="none"
          />
        </View>
        {touched && (errorFor('window') || errors.some((e) => e.field === 'window')) ? (
          <Text tone="danger" variant="caption">
            {errorFor('window') === 'window_both_or_neither'
              ? t('menu_form.windowBoth')
              : errorFor('window') === 'window_format'
                ? t('menu_form.windowFormat')
                : t('menu_form.windowOrder')}
          </Text>
        ) : null}

        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{t('menu_form.visibleQr')}</Text>
            <Text tone="muted" variant="caption">
              {t('menu_form.catQrHint')}
            </Text>
          </View>
          <Toggle
            value={visibleQr}
            onValueChange={setVisibleQr}
            disabled={submitting}
            accessibilityLabel={t("a11y_labels.visibleOnQr")}
          />
        </View>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{t("inline_text.visibleOnTakeaway")}</Text>
            <Text tone="muted" variant="caption">
              {t('menu_form.catTakeawayHint')}
            </Text>
          </View>
          <Toggle
            value={visibleTakeaway}
            onValueChange={setVisibleTakeaway}
            disabled={submitting}
            accessibilityLabel={t("a11y_labels.visibleOnTakeawayA11y")}
          />
        </View>

        <View style={styles.actions}>
          <Button
            label={t("common.cancel")}
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            style={{ flex: 1 }}
          />
          <Button
            label={submitting ? t('menu_ui.saving') : initial ? t('menu_ui.save') : t('menu_ui.create')}
            onPress={handleSubmit}
            loading={submitting}
            disabled={!canSubmit}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Sheet>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  windowRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
