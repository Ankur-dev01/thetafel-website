// Client-side validation. UX only — server always re-validates the
// normalized patch and is the authority. Rules ported from the shared
// modules in `thetafel-website-main/lib/dashboard/menu/*Validation.ts`.

import {
  ALLERGEN_CODES,
  DIET_CODES,
  VALID_VAT_RATES,
  type CategoryPatch,
  type ItemPatch,
  type VariantPatch,
} from './types';

export type ValidationError = { field: string; code: string };

// ─── Category ──────────────────────────────────────────────────────────────

export const MAX_CATEGORY_NAME_LENGTH = 60;
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function normalizeCategoryPatch(patch: CategoryPatch): CategoryPatch {
  return {
    name_nl: (patch.name_nl ?? '').trim(),
    name_en: patch.name_en?.trim() || null,
    window_start: patch.window_start ? patch.window_start : null,
    window_end: patch.window_end ? patch.window_end : null,
    visible_takeaway: patch.visible_takeaway,
    visible_qr: patch.visible_qr,
  };
}

export function validateCategoryPatch(patch: CategoryPatch): ValidationError[] {
  const errors: ValidationError[] = [];

  const trimmedNl = (patch.name_nl ?? '').trim();
  if (trimmedNl.length === 0)
    errors.push({ field: 'name_nl', code: 'name_nl_required' });
  else if (trimmedNl.length > MAX_CATEGORY_NAME_LENGTH)
    errors.push({ field: 'name_nl', code: 'name_nl_too_long' });

  if (patch.name_en != null && patch.name_en.trim().length > MAX_CATEGORY_NAME_LENGTH) {
    errors.push({ field: 'name_en', code: 'name_en_too_long' });
  }

  const hasStart = patch.window_start != null && patch.window_start !== '';
  const hasEnd = patch.window_end != null && patch.window_end !== '';
  if (hasStart !== hasEnd) {
    errors.push({ field: 'window', code: 'window_both_or_neither' });
  } else if (hasStart && hasEnd) {
    if (!HHMM_RE.test(patch.window_start!) || !HHMM_RE.test(patch.window_end!)) {
      errors.push({ field: 'window', code: 'window_format' });
    } else if (patch.window_start! >= patch.window_end!) {
      errors.push({ field: 'window', code: 'window_start_not_before_end' });
    }
  }

  return errors;
}

// ─── Item ──────────────────────────────────────────────────────────────────

export const MAX_ITEM_NAME_LENGTH = 80;
export const MAX_DESCRIPTION_LENGTH = 500;
export const MAX_PRICE_CENTS = 99999; // €999.99
export const MAX_TAGS = 20;

const VALID_TAGS = new Set<string>([...ALLERGEN_CODES, ...DIET_CODES]);
const VALID_VAT = new Set<number>(VALID_VAT_RATES);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeItemPatch(patch: ItemPatch): ItemPatch {
  return {
    category_id: patch.category_id.trim(),
    name_nl: (patch.name_nl ?? '').trim(),
    name_en: patch.name_en?.trim() || null,
    description_nl: patch.description_nl?.trim() || null,
    description_en: patch.description_en?.trim() || null,
    price_cents: patch.price_cents,
    vat_rate_bp: patch.vat_rate_bp,
    dietary_tags: [...new Set(patch.dietary_tags)],
    visible_takeaway: patch.visible_takeaway,
    visible_qr: patch.visible_qr,
    available: patch.available,
  };
}

export function validateItemPatch(patch: ItemPatch): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!patch.category_id || !UUID_RE.test(patch.category_id)) {
    errors.push({ field: 'category_id', code: 'category_id_required' });
  }

  const trimmedNl = (patch.name_nl ?? '').trim();
  if (trimmedNl.length === 0)
    errors.push({ field: 'name_nl', code: 'name_nl_required' });
  else if (trimmedNl.length > MAX_ITEM_NAME_LENGTH)
    errors.push({ field: 'name_nl', code: 'name_nl_too_long' });

  if (patch.name_en != null && patch.name_en.trim().length > MAX_ITEM_NAME_LENGTH) {
    errors.push({ field: 'name_en', code: 'name_en_too_long' });
  }

  if (patch.description_nl != null && patch.description_nl.length > MAX_DESCRIPTION_LENGTH) {
    errors.push({ field: 'description_nl', code: 'description_nl_too_long' });
  }
  if (patch.description_en != null && patch.description_en.length > MAX_DESCRIPTION_LENGTH) {
    errors.push({ field: 'description_en', code: 'description_en_too_long' });
  }

  if (!Number.isInteger(patch.price_cents))
    errors.push({ field: 'price_cents', code: 'price_not_integer' });
  else if (patch.price_cents < 0)
    errors.push({ field: 'price_cents', code: 'price_negative' });
  else if (patch.price_cents > MAX_PRICE_CENTS)
    errors.push({ field: 'price_cents', code: 'price_too_high' });

  if (!VALID_VAT.has(patch.vat_rate_bp))
    errors.push({ field: 'vat_rate_bp', code: 'vat_invalid' });

  if (!Array.isArray(patch.dietary_tags)) {
    errors.push({ field: 'dietary_tags', code: 'tags_not_array' });
  } else {
    if (patch.dietary_tags.length > MAX_TAGS)
      errors.push({ field: 'dietary_tags', code: 'tags_too_many' });
    for (const t of patch.dietary_tags) {
      if (!VALID_TAGS.has(t)) {
        errors.push({ field: 'dietary_tags', code: 'tag_unknown' });
        break;
      }
    }
  }

  return errors;
}

// ─── Variant ───────────────────────────────────────────────────────────────

export const MAX_VARIANT_NAME_LENGTH = 60;
export const MAX_PRICE_DELTA_CENTS = 99999;

export function normalizeVariantPatch(patch: VariantPatch): VariantPatch {
  return {
    name_nl: (patch.name_nl ?? '').trim(),
    price_delta_cents: patch.price_delta_cents,
  };
}

export function validateVariantPatch(patch: VariantPatch): ValidationError[] {
  const errors: ValidationError[] = [];
  const trimmed = (patch.name_nl ?? '').trim();
  if (trimmed.length === 0)
    errors.push({ field: 'name_nl', code: 'variant_name_required' });
  else if (trimmed.length > MAX_VARIANT_NAME_LENGTH)
    errors.push({ field: 'name_nl', code: 'variant_name_too_long' });
  if (!Number.isInteger(patch.price_delta_cents))
    errors.push({ field: 'price_delta_cents', code: 'price_delta_not_integer' });
  else if (Math.abs(patch.price_delta_cents) > MAX_PRICE_DELTA_CENTS)
    errors.push({ field: 'price_delta_cents', code: 'price_delta_too_extreme' });
  return errors;
}

// ─── Photo (client-side smoke check only) ──────────────────────────────────

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_MIN_DIMENSION = 400;
export const PHOTO_ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;

// UI-side smoke check. Never a substitute for server validation.
export function checkPhotoSmoke(input: {
  bytes?: number;
  width?: number;
  height?: number;
  mime?: string;
}): ValidationError[] {
  const errors: ValidationError[] = [];
  if (typeof input.bytes === 'number' && input.bytes > PHOTO_MAX_BYTES) {
    errors.push({ field: 'photo', code: 'too_large' });
  }
  if (
    typeof input.width === 'number' &&
    typeof input.height === 'number' &&
    Math.min(input.width, input.height) < PHOTO_MIN_DIMENSION
  ) {
    errors.push({ field: 'photo', code: 'too_small' });
  }
  if (
    typeof input.width === 'number' &&
    typeof input.height === 'number' &&
    input.width > 0 &&
    input.height > 0
  ) {
    const aspect = Math.max(input.width, input.height) / Math.min(input.width, input.height);
    if (aspect > 5) errors.push({ field: 'photo', code: 'bad_aspect_ratio' });
  }
  if (input.mime && !PHOTO_ALLOWED_MIME.includes(input.mime as (typeof PHOTO_ALLOWED_MIME)[number])) {
    errors.push({ field: 'photo', code: 'bad_mime' });
  }
  return errors;
}
