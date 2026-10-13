import { Image } from 'expo-image';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import type { PhotoAsset } from '@/api/menu';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, Input, Text, Toggle } from '@/components/primitives';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useMenu } from '@/hooks/useMenu';
import type { ItemPatch, MenuItem } from '@/lib/menu/types';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_ITEM_NAME_LENGTH,
  MAX_PRICE_CENTS,
  checkPhotoSmoke,
  normalizeItemPatch,
  validateItemPatch,
} from '@/lib/menu/validation';
import { VAT_LOW_BP } from '@/lib/menu/types';
import { useT } from '@/i18n';

import { DietaryTagPicker } from './DietaryTagPicker';
import { ItemDeleteConfirm } from './ItemDeleteConfirm';
import { MenuSkeleton } from './MenuSkeleton';
import { PhotoActionSheet } from './PhotoActionSheet';
import { VariantsEditor } from './VariantsEditor';
import { VatPicker } from './VatPicker';

export function ItemEditorScreen() {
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
    navigation.setOptions({ title: isCreate ? 'New item' : 'Item' });
  }, [navigation, isCreate]);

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

  // Hydrate form when the item loads.
  useEffect(() => {
    if (!item) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCategoryId(item.category_id ?? initialCategoryId);
    setNameNl(item.name_nl ?? '');
    setNameEn(item.name_en ?? '');
    setDescriptionNl(item.description_nl ?? '');
    setDescriptionEn(item.description_en ?? '');
    setPriceEuros(formatCentsForInput(item.price_cents));
    setVatBp(item.vat_rate_bp);
    setTags(item.dietary_tags);
    setAvailable(item.available);
    setVisibleTakeaway(item.visible_takeaway);
    setVisibleQr(item.visible_qr);
  }, [item, initialCategoryId]);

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
  const canSave = errors.length === 0 && !invalidPrice && !busy;

  function surface(err: { kind: string; status: number; message: string }, verb: string) {
    if (err.kind === 'UNAUTHENTICATED') {
      toast.show(t('common_toasts.notConnected'), 'error');
      return;
    }
    if (err.status === 403 || err.kind === 'FORBIDDEN') {
      toast.show("You don't have permission to modify the menu.", 'error');
      return;
    }
    if (err.status === 429) {
      toast.show(t('common_toasts.rateLimited'), 'error');
      return;
    }
    toast.show(err.message || `Failed to ${verb}.`, 'error');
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
      toast.show(isCreate ? 'Item created.' : 'Item saved.', 'success');
      if (isCreate) router.back();
    } else {
      surface(result.error, isCreate ? 'create item' : 'save item');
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
      router.back();
    } else {
      surface(result.error, 'delete item');
    }
  }

  async function handlePhotoPicked(asset: PhotoAsset) {
    if (!item) {
      toast.show(t('menu_toasts.saveItemFirst'), 'info');
      setPhotoSheetOpen(false);
      return;
    }
    const smokeErrors = checkPhotoSmoke({ mime: asset.mime });
    if (smokeErrors.length > 0) {
      toast.show(t('menu_toasts.unsupportedFormat'), 'error');
      return;
    }
    setBusy('photo');
    const result = await menu.uploadPhoto(item.id, asset);
    setBusy(null);
    setPhotoSheetOpen(false);
    if (result.ok) {
      toast.show(t('menu_toasts.photoUploaded'), 'success');
    } else {
      surface(result.error, 'upload photo');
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
      surface(result.error, 'delete photo');
    }
  }

  if (menu.loading && !menu.data) {
    return (
      <ScrollView contentContainerStyle={styles.body}>
        <MenuSkeleton />
      </ScrollView>
    );
  }

  if (menu.error) {
    return (
      <ScrollView contentContainerStyle={styles.body}>
        <Card>
          <ErrorState
            title={t("empty.menuNotConnected")}
            message={menu.error.message}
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
            message="It may have been deleted or the link is stale."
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
              PHOTO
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
                    No photo
                  </Text>
                </View>
              )}
              <View style={{ flex: 1, gap: spacing.sm }}>
                <Button
                  label={item?.photo_url ? 'Replace / delete' : 'Add photo'}
                  variant="secondary"
                  onPress={() => setPhotoSheetOpen(true)}
                  disabled={busy !== null}
                  fullWidth
                />
                <Text tone="muted" variant="caption">
                  JPG, PNG, WebP · ≤ 5 MB · min 400px.
                </Text>
              </View>
            </View>
          </Card>
        ) : (
          <Card>
            <Text variant="overline" tone="muted">
              PHOTO
            </Text>
            <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
              Save the item first — a new item needs an id before a photo can
              be attached.
            </Text>
          </Card>
        )}

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            NAMES
          </Text>
          <View style={{ gap: spacing.md }}>
            <Input
              label={`Dutch name (required, max ${MAX_ITEM_NAME_LENGTH})`}
              placeholder="Wagyu-hamburger"
              value={nameNl}
              onChangeText={(t) => setNameNl(t.slice(0, MAX_ITEM_NAME_LENGTH))}
              editable={busy === null}
              error={
                errorFor('name_nl') === 'name_nl_required'
                  ? 'Dutch name is required.'
                  : errorFor('name_nl') === 'name_nl_too_long'
                    ? `Max ${MAX_ITEM_NAME_LENGTH} characters.`
                    : undefined
              }
            />
            <Input
              label={`English name (optional, max ${MAX_ITEM_NAME_LENGTH})`}
              placeholder="Wagyu burger"
              value={nameEn}
              onChangeText={(t) => setNameEn(t.slice(0, MAX_ITEM_NAME_LENGTH))}
              editable={busy === null}
              error={
                errorFor('name_en') === 'name_en_too_long'
                  ? `Max ${MAX_ITEM_NAME_LENGTH} characters.`
                  : undefined
              }
            />
          </View>
        </Card>

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            DESCRIPTIONS
          </Text>
          <View style={{ gap: spacing.md }}>
            <Input
              label={`Dutch description (optional, max ${MAX_DESCRIPTION_LENGTH})`}
              placeholder="Brioche, cheddar, augurken, patat."
              value={descriptionNl}
              onChangeText={(t) => setDescriptionNl(t.slice(0, MAX_DESCRIPTION_LENGTH))}
              editable={busy === null}
              multiline
              numberOfLines={3}
              error={
                errorFor('description_nl') === 'description_nl_too_long'
                  ? `Max ${MAX_DESCRIPTION_LENGTH} characters.`
                  : undefined
              }
            />
            <Input
              label={`English description (optional, max ${MAX_DESCRIPTION_LENGTH})`}
              placeholder="Brioche, cheddar, pickles, fries."
              value={descriptionEn}
              onChangeText={(t) => setDescriptionEn(t.slice(0, MAX_DESCRIPTION_LENGTH))}
              editable={busy === null}
              multiline
              numberOfLines={3}
              error={
                errorFor('description_en') === 'description_en_too_long'
                  ? `Max ${MAX_DESCRIPTION_LENGTH} characters.`
                  : undefined
              }
            />
          </View>
        </Card>

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            PRICE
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
                  ? 'Enter a number like 24.50.'
                  : errorFor('price_cents') === 'price_too_high'
                    ? `Max €${(MAX_PRICE_CENTS / 100).toFixed(2)}.`
                    : errorFor('price_cents') === 'price_negative'
                      ? 'Price cannot be negative.'
                      : undefined
              }
            />
            <VatPicker value={vatBp} onChange={setVatBp} disabled={busy !== null} />
          </View>
        </Card>

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            DIETARY TAGS
          </Text>
          <DietaryTagPicker
            value={tags}
            onChange={setTags}
            disabled={busy !== null}
          />
        </Card>

        <Card>
          <Text variant="overline" tone="muted" style={{ marginBottom: spacing.md }}>
            AVAILABILITY & VISIBILITY
          </Text>
          <View style={{ gap: spacing.sm }}>
            <ToggleRow
              label={t("misc_fields.menuAvailable")}
              hint="Cooks can currently plate this item."
              value={available}
              onChange={setAvailable}
              disabled={busy !== null}
            />
            <ToggleRow
              label={t("menu_fields.visibleOnQr")}
              hint="Guests scanning table QR codes can see this item."
              value={visibleQr}
              onChange={setVisibleQr}
              disabled={busy !== null}
            />
            <ToggleRow
              label={t("menu_fields.visibleOnTakeaway")}
              hint="Online-ordering guests can see this item."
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
                else surface(r.error, 'add variant');
                return { ok: r.ok };
              }}
              onUpdate={async (id, p) => {
                setBusy('save');
                const r = await menu.updateVariant(item.id, id, p);
                setBusy(null);
                if (r.ok) toast.show(t('menu_toasts.variantSaved'), 'success');
                else surface(r.error, 'save variant');
                return { ok: r.ok };
              }}
              onDelete={async (id) => {
                setBusy('save');
                const r = await menu.deleteVariant(item.id, id);
                setBusy(null);
                if (r.ok) toast.show(t('menu_toasts.variantDeleted'), 'success');
                else surface(r.error, 'delete variant');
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

      <View style={styles.saveBar}>
        <Button
          label={
            busy === 'save' ? 'Saving…' : isCreate ? 'Create item' : 'Save item'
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
    shadowColor: palette.earth,
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
