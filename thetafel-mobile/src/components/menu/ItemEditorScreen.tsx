import { Image } from 'expo-image';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { TafelApiError } from '@/api/client';
import type { PhotoAsset } from '@/api/menu';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, Input, Text, Toggle } from '@/components/primitives';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useMenu } from '@/hooks/useMenu';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import type { ItemPatch, MenuItem } from '@/lib/menu/types';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_ITEM_NAME_LENGTH,
  MAX_PRICE_CENTS,
  normalizeItemPatch,
  validateItemPatch,
} from '@/lib/menu/validation';
import { VAT_LOW_BP } from '@/lib/menu/types';
import { useT } from '@/i18n';
import { errorMessage } from '@/lib/apiErrors';

import { DietaryTagPicker } from './DietaryTagPicker';
import { ItemDeleteConfirm } from './ItemDeleteConfirm';
import { MenuSkeleton } from './MenuSkeleton';
import { PhotoActionSheet } from './PhotoActionSheet';
import { VariantsEditor } from './VariantsEditor';
import { VatPicker } from './VatPicker';

const LEAVE_DELAY_MS = 120;

export function ItemEditorScreen() {
  const safeBottom = useSafeAreaInsets();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const params = useLocalSearchParams<{ itemId: string; category?: string }>();
  const navigation = useNavigation();
  const menu = useMenu();
  const toast = useToast();
  const { t } = useT();

  const isCreate = params.itemId === 'new';
  const item: MenuItem | null = useMemo(() => {
    if (isCreate || !menu.data) return null;
    return menu.data.items.find((i) => i.id === params.itemId) ?? null;
  }, [isCreate, menu.data, params.itemId]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: isCreate ? t('menu_ui.newItem') : t('menu_ui.item') });
  }, [navigation, isCreate, t]);

  const initialCategoryId =
    (params.category as string | undefined) ??
    item?.category_id ??
    menu.data?.categories[0]?.id ??
    '';

  // Form state
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [nameNl, setNameNl] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [descriptionNl, setDescriptionNl] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [priceEuros, setPriceEuros] = useState('');
  const [vatBp, setVatBp] = useState<number>(VAT_LOW_BP);
  const [tags, setTags] = useState<string[]>([]);
  const [available, setAvailable] = useState(true);
  const [visibleTakeaway, setVisibleTakeaway] = useState(true);
  const [visibleQr, setVisibleQr] = useState(true);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState<'save' | 'photo' | 'delete' | null>(null);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Set once the save or delete is done; the effect below then leaves the
  // screen. Kept in state (not a direct router.back()) so the unsaved-changes
  // guard has already switched off when the screen is removed.
  const [exitAfter, setExitAfter] = useState(false);

  // Snapshot of the form as loaded. The form is "dirty" when it differs.
  const formKey = JSON.stringify([
    categoryId, nameNl, nameEn, descriptionNl, descriptionEn, priceEuros,
    vatBp, tags, available, visibleTakeaway, visibleQr,
  ]);
  // A new item starts from the empty form; an existing one gets its
  // baseline when it hydrates below.
  const [baseline, setBaseline] = useState<string | null>(() => (isCreate ? formKey : null));

  // Hydrate the form once per item. The shared menu refreshes in the
  // background (screen focus, photo upload, variant edits); re-hydrating on
  // every refresh would wipe what the person is typing.
  const hydratedId = useRef<string | null>(null);
  useEffect(() => {
    if (!item || hydratedId.current === item.id) return;
    hydratedId.current = item.id;
    const next = {
      categoryId: item.category_id ?? initialCategoryId,
      nameNl: item.name_nl ?? '',
      nameEn: item.name_en ?? '',
      descriptionNl: item.description_nl ?? '',
      descriptionEn: item.description_en ?? '',
      priceEuros: formatCentsForInput(item.price_cents),
    };
    setCategoryId(next.categoryId);
    setNameNl(next.nameNl);
    setNameEn(next.nameEn);
    setDescriptionNl(next.descriptionNl);
    setDescriptionEn(next.descriptionEn);
    setPriceEuros(next.priceEuros);
    setVatBp(item.vat_rate_bp);
    setTags(item.dietary_tags);
    setAvailable(item.available);
    setVisibleTakeaway(item.visible_takeaway);
    setVisibleQr(item.visible_qr);
    setBaseline(
      JSON.stringify([
        next.categoryId, next.nameNl, next.nameEn, next.descriptionNl, next.descriptionEn,
        next.priceEuros, item.vat_rate_bp, item.dietary_tags, item.available,
        item.visible_takeaway, item.visible_qr,
      ]),
    );
  }, [item, initialCategoryId]);

  // Leave a moment later, not in the same update: on Android, dropping the
  // unsaved-changes guard and removing the screen at once makes the header
  // redraw on a screen that is already gone, which crashes the whole app.
  useEffect(() => {
    if (!exitAfter) return;
    Keyboard.dismiss();
    const timer = setTimeout(() => router.back(), LEAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [exitAfter]);

  const dirty = baseline !== null && formKey !== baseline && !exitAfter;
  useUnsavedChangesGuard(dirty);

  const parsedPriceCents = parseCentsInput(priceEuros);
  const patch: ItemPatch = normalizeItemPatch({
    category_id: categoryId,
    name_nl: nameNl,
    name_en: nameEn || null,
    description_nl: descriptionNl || null,
    description_en: descriptionEn || null,
    price_cents: parsedPriceCents ?? 0,
    vat_rate_bp: vatBp,
    dietary_tags: tags,
    visible_takeaway: visibleTakeaway,
    visible_qr: visibleQr,
    available,
  });
  const errors = validateItemPatch(patch);
  const invalidPrice = parsedPriceCents == null;
  const errorFor = (field: string) =>
    touched ? errors.find((e) => e.field === field)?.code : undefined;
  const canSave = errors.length === 0 && !invalidPrice && !busy && !exitAfter;

  function surface(err: TafelApiError, fallbackKey: string) {
    toast.show(errorMessage(err, t, fallbackKey), 'error');
  }

  async function handleSave() {
    setTouched(true);
    if (!canSave) return;
    setBusy('save');
    const result = isCreate
      ? await menu.createItem(patch)
      : await menu.updateItem(item!.id, patch);
    setBusy(null);
    if (result.ok) {
      toast.show(isCreate ? t('menu_toasts.itemCreated') : t('menu_toasts.itemSaved'), 'success');
      if (isCreate) setExitAfter(true);
      else setBaseline(formKey);
    } else {
      surface(result.error, 'menu_toasts.saveFailed');
    }
  }

  async function handleDelete() {
    if (!item) return;
    setBusy('delete');
    const result = await menu.deleteItem(item.id);
    setBusy(null);
    setDeleteOpen(false);
    if (result.ok) {
      toast.show(t('menu_toasts.itemDeleted'), 'success');
      setExitAfter(true);
    } else {
      surface(result.error, 'menu_toasts.deleteFailed');
    }
  }

  async function handlePhotoPicked(asset: PhotoAsset) {
    if (!item) {
      toast.show(t('menu_toasts.saveItemFirst'), 'info');
      setPhotoSheetOpen(false);
      return;
    }
    // No client-side type check: every photo (HEIC included) is re-encoded
    // to JPEG before upload (lib/menu/preparePhoto.ts).
    setBusy('photo');
    const result = await menu.uploadPhoto(item.id, asset);
    setBusy(null);
    setPhotoSheetOpen(false);
    if (result.ok) {
      toast.show(t('menu_toasts.photoUploaded'), 'success');
    } else {
      surface(result.error, 'errors.upload_failed');
    }
  }

  async function handlePhotoDelete() {
    if (!item) return;
    setBusy('photo');
    const result = await menu.deletePhoto(item.id);
    setBusy(null);
    setPhotoSheetOpen(false);
    if (result.ok) {
      toast.show(t('menu_toasts.photoRemoved'), 'success');
    } else {
      surface(result.error, 'menu_toasts.photoDeleteFailed');
    }
  }

  if (menu.loading && !menu.data) {
    return (
      <ScrollView contentContainerStyle={styles.body}>
        <MenuSkeleton />
      </ScrollView>
    );
  }

  // Leaving after a delete: the item is already gone from the refreshed
  // menu, so render nothing instead of flashing "item not found". After
  // creating, the form simply stays until the screen is gone.
  if (!isCreate && !item && (exitAfter || busy === 'delete')) {
    return <View style={styles.root} />;
  }

  if (menu.error && !menu.data) {
    return (
      <ScrollView contentContainerStyle={styles.body}>
        <Card>
          <ErrorState
            title={t('empty.menuLoadFailed')}
            message={errorMessage(menu.error, t)}
            onRetry={menu.refresh}
          />
        </Card>
      </ScrollView>
    );
  }

  if (!isCreate && !item) {
    return (
      <ScrollView contentContainerStyle={styles.body}>
        <Card>
          <ErrorState
            title={t("empty.itemNotFound")}
            message={t('menu_ui.itemNotFoundBody')}
            onRetry={menu.refresh}
          />
        </Card>
      </ScrollView>
    );
  }

  const variants = item
    ? (menu.data?.variants ?? []).filter((v) => v.item_id === item.id)
    : [];

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {menu.source === 'fixture' ? <DevFixtureBanner /> : null}

        {/* Photo card (edit only — server needs an item id first) */}
        {!isCreate ? (
          <Card>
            <Text variant="overline" tone="muted">
              {t('menu_photo.section')}
            </Text>
            <View style={styles.photoRow}>
              {item?.photo_url ? (
                <Image
                  source={{ uri: item.photo_url }}
                  style={styles.photo}
                  contentFit="cover"
                  transition={120}
                />
              ) : (
                <View style={[styles.photo, styles.photoPlaceholder]}>
                  <Text tone="muted" variant="caption">
                    {t('menu_photo.none')}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1, gap: spacing.sm }}>
                <Button
                  label={item?.photo_url ? t('menu_photo.replaceDelete') : t('menu_photo.add')}
                  variant="secondary"
                  onPress={() => setPhotoSheetOpen(true)}
                  disabled={busy !== null}
                  fullWidth
                />
                <Text tone="muted" variant="caption">
                  {busy === 'photo' ? t('menu_toasts.photoPreparing') : t('menu_photo.hintShort')}
                </Text>
              </View>
            </View>
          </Card>
        ) : (
          <Card>
            <Text variant="overline" tone="muted">
              {t('menu_photo.section')}
            </Text>
            <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
              {t('menu_toasts.saveItemFirst')}
            </Text>
          </Card>
        )}

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            {t('menu_form.names')}
          </Text>
          <View style={{ gap: spacing.md }}>
            <Input
              label={t('menu_form.nameNl', { max: MAX_ITEM_NAME_LENGTH })}
              placeholder={t('menu_ui.namePh')}
              value={nameNl}
              onChangeText={(t) => setNameNl(t.slice(0, MAX_ITEM_NAME_LENGTH))}
              editable={busy === null}
              error={
                errorFor('name_nl') === 'name_nl_required'
                  ? t('menu_form.nameNlRequired')
                  : errorFor('name_nl') === 'name_nl_too_long'
                    ? t('menu_form.maxChars', { max: MAX_ITEM_NAME_LENGTH })
                    : undefined
              }
            />
            <Input
              label={t('menu_form.nameEn', { max: MAX_ITEM_NAME_LENGTH })}
              placeholder={t('menu_ui.namePh')}
              value={nameEn}
              onChangeText={(t) => setNameEn(t.slice(0, MAX_ITEM_NAME_LENGTH))}
              editable={busy === null}
              error={
                errorFor('name_en') === 'name_en_too_long'
                  ? t('menu_form.maxChars', { max: MAX_ITEM_NAME_LENGTH })
                  : undefined
              }
            />
          </View>
        </Card>

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            {t('menu_form.descriptions')}
          </Text>
          <View style={{ gap: spacing.md }}>
            <Input
              label={t('menu_form.descNl', { max: MAX_DESCRIPTION_LENGTH })}
              placeholder={t('menu_ui.descNlPh')}
              value={descriptionNl}
              onChangeText={(t) => setDescriptionNl(t.slice(0, MAX_DESCRIPTION_LENGTH))}
              editable={busy === null}
              multiline
              numberOfLines={3}
              error={
                errorFor('description_nl') === 'description_nl_too_long'
                  ? t('menu_form.maxChars', { max: MAX_DESCRIPTION_LENGTH })
                  : undefined
              }
            />
            <Input
              label={t('menu_form.descEn', { max: MAX_DESCRIPTION_LENGTH })}
              placeholder={t('menu_ui.descEnPh')}
              value={descriptionEn}
              onChangeText={(t) => setDescriptionEn(t.slice(0, MAX_DESCRIPTION_LENGTH))}
              editable={busy === null}
              multiline
              numberOfLines={3}
              error={
                errorFor('description_en') === 'description_en_too_long'
                  ? t('menu_form.maxChars', { max: MAX_DESCRIPTION_LENGTH })
                  : undefined
              }
            />
          </View>
        </Card>

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            {t('menu_form.price')}
          </Text>
          <View style={{ gap: spacing.md }}>
            <Input
              label={t("menu_fields.priceEur")}
              placeholder="24.50"
              value={priceEuros}
              onChangeText={setPriceEuros}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
              editable={busy === null}
              error={
                touched && invalidPrice
                  ? t('menu_form.priceFormat')
                  : errorFor('price_cents') === 'price_too_high'
                    ? t('menu_form.priceMax', { max: (MAX_PRICE_CENTS / 100).toFixed(2) })
                    : errorFor('price_cents') === 'price_negative'
                      ? t('menu_form.priceNegative')
                      : undefined
              }
            />
            <VatPicker value={vatBp} onChange={setVatBp} disabled={busy !== null} />
          </View>
        </Card>

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            {t('menu_form.dietaryTags')}
          </Text>
          <DietaryTagPicker
            value={tags}
            onChange={setTags}
            disabled={busy !== null}
          />
        </Card>

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            {t('menu_form.availabilityHeading')}
          </Text>
          <View style={{ gap: spacing.sm }}>
            <ToggleRow
              label={t("misc_fields.menuAvailable")}
              hint={t('menu_ui.availableHint')}
              value={available}
              onChange={setAvailable}
              disabled={busy !== null}
            />
            <ToggleRow
              label={t("menu_fields.visibleOnQr")}
              hint={t('menu_form.qrHint')}
              value={visibleQr}
              onChange={setVisibleQr}
              disabled={busy !== null}
            />
            <ToggleRow
              label={t("menu_fields.visibleOnTakeaway")}
              hint={t('menu_form.takeawayHint')}
              value={visibleTakeaway}
              onChange={setVisibleTakeaway}
              disabled={busy !== null}
            />
          </View>
        </Card>

        {!isCreate && item ? (
          <Card>
            <VariantsEditor
              variants={variants}
              disabled={busy !== null}
              onCreate={async (p) => {
                setBusy('save');
                const r = await menu.createVariant(item.id, p);
                setBusy(null);
                if (r.ok) toast.show(t('menu_toasts.variantAdded'), 'success');
                else surface(r.error, 'menu_toasts.saveFailed');
                return { ok: r.ok };
              }}
              onUpdate={async (id, p) => {
                setBusy('save');
                const r = await menu.updateVariant(item.id, id, p);
                setBusy(null);
                if (r.ok) toast.show(t('menu_toasts.variantSaved'), 'success');
                else surface(r.error, 'menu_toasts.saveFailed');
                return { ok: r.ok };
              }}
              onDelete={async (id) => {
                setBusy('save');
                const r = await menu.deleteVariant(item.id, id);
                setBusy(null);
                if (r.ok) toast.show(t('menu_toasts.variantDeleted'), 'success');
                else surface(r.error, 'menu_toasts.deleteFailed');
                return { ok: r.ok };
              }}
            />
          </Card>
        ) : null}

        {!isCreate && item ? (
          <Button
            label={t("menu_fields.deleteItem")}
            variant="destructive"
            onPress={() => setDeleteOpen(true)}
            disabled={busy !== null}
            fullWidth
          />
        ) : null}
      </ScrollView>

      <View style={[styles.saveBar, { bottom: safeBottom.bottom + spacing.lg }]}>
        <Button
          label={
            busy === 'save' ? t('menu_form.saving') : isCreate ? t('menu_form.createItem') : t('menu_form.saveItem')
          }
          onPress={handleSave}
          loading={busy === 'save'}
          disabled={!canSave}
          fullWidth
          size="lg"
        />
      </View>

      <PhotoActionSheet
        visible={photoSheetOpen}
        hasExistingPhoto={!!item?.photo_url}
        submitting={busy === 'photo'}
        onDismiss={() => (busy === 'photo' ? undefined : setPhotoSheetOpen(false))}
        onPicked={handlePhotoPicked}
        onDeleteExisting={handlePhotoDelete}
      />

      <ItemDeleteConfirm
        visible={deleteOpen}
        item={item}
        onDismiss={() => (busy === 'delete' ? undefined : setDeleteOpen(false))}
        onConfirm={handleDelete}
      />
    </View>
  );
}

function ToggleRow({
  label,
  hint,
  value,
  onChange,
  disabled,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        <Text tone="muted" variant="caption">
          {hint}
        </Text>
      </View>
      <Toggle
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={label}
      />
    </View>
  );
}

function formatCentsForInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

function parseCentsInput(v: string): number | null {
  const trimmed = v.trim().replace(',', '.');
  if (trimmed.length === 0) return null;
  const match = /^\d{1,4}(?:\.\d{1,2})?$/.exec(trimmed);
  if (!match) return null;
  const n = parseFloat(trimmed);
  if (Number.isNaN(n) || n < 0) return null;
  return Math.round(n * 100);
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: 120,
    gap: spacing.lg,
  },
  photoRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
    alignItems: 'center',
  },
  photo: {
    width: 84,
    height: 84,
    borderRadius: 16,
    backgroundColor: semantic.bg.muted,
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  saveBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xl,
  },
});
