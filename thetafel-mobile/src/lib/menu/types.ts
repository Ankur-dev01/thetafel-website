// Types mirrored from `thetafel-website-main/lib/dashboard/queries/menu.ts`,
// `lib/dashboard/menu/*Validation.ts`, `lib/dashboard/menu/vatRates.ts`, and
// `lib/menu/allergens.ts`. Kept intentionally close to the server contract so
// the mobile client can round-trip patches without translation.

// ─── Enums ─────────────────────────────────────────────────────────────────

export const ALLERGEN_CODES = [
  'contains_gluten',
  'contains_dairy',
  'contains_egg',
  'contains_nuts',
  'contains_peanuts',
  'contains_soy',
  'contains_fish',
  'contains_shellfish',
  'contains_sesame',
  'contains_mustard',
  'contains_alcohol',
  'spicy',
] as const;
export type AllergenCode = (typeof ALLERGEN_CODES)[number];

export const DIET_CODES = [
  'vegan',
  'vegetarian',
  'halal',
  'kosher',
  'gluten_free',
] as const;
export type DietCode = (typeof DIET_CODES)[number];

export type DietaryTag = AllergenCode | DietCode;

// VAT — basis points (900 = 9%, 2100 = 21%).
export const VAT_LOW_BP = 900;
export const VAT_HIGH_BP = 2100;
export const VALID_VAT_RATES = [VAT_LOW_BP, VAT_HIGH_BP] as const;
export type VatRateBp = (typeof VALID_VAT_RATES)[number];

// ─── Response shapes (dashboard read — currently RSC-only) ─────────────────

export type MenuCategory = {
  id: string;
  name_nl: string;
  name_en: string | null;
  display_order: number | null;
  window_start: string | null; // 'HH:MM'
  window_end: string | null;
  visible_takeaway: boolean;
  visible_qr: boolean;
  item_count: number;
};

export type MenuItem = {
  id: string;
  category_id: string | null;
  category_name: string | null;
  name_nl: string;
  name_en: string | null;
  description_nl: string | null;
  description_en: string | null;
  price_cents: number;
  currency: string;
  vat_rate_bp: number;
  dietary_tags: string[];
  available: boolean;
  visible_takeaway: boolean;
  visible_qr: boolean;
  photo_url: string | null;
  photo_path: string | null;
  photo_thumb_url: string | null;
  photo_thumb_path: string | null;
  display_order: number | null;
};

export type MenuItemVariant = {
  id: string;
  item_id: string;
  name_nl: string;
  price_delta_cents: number;
  created_at: string;
};

export type MenuTotals = {
  categories: number;
  items: number;
  unavailable: number;
};

export type MenuPayload = {
  categories: MenuCategory[];
  items: MenuItem[];
  variants?: MenuItemVariant[]; // present in fixture; server payload may not include when it lands
  totals: MenuTotals;
};

// ─── Patch shapes (mirroring server-side validation) ───────────────────────

export type CategoryPatch = {
  name_nl: string;
  name_en?: string | null;
  window_start?: string | null;
  window_end?: string | null;
  visible_takeaway: boolean;
  visible_qr: boolean;
};

export type ItemPatch = {
  category_id: string;
  name_nl: string;
  name_en?: string | null;
  description_nl?: string | null;
  description_en?: string | null;
  price_cents: number;
  vat_rate_bp: number;
  dietary_tags: string[];
  visible_takeaway: boolean;
  visible_qr: boolean;
  available: boolean;
};

export type VariantPatch = {
  name_nl: string; // Dutch-only — server has no name_en.
  price_delta_cents: number;
};

// ─── Helpers ───────────────────────────────────────────────────────────────

const ALLERGEN_SET = new Set<string>(ALLERGEN_CODES as readonly string[]);
const DIET_SET = new Set<string>(DIET_CODES as readonly string[]);

export function splitTags(tags: readonly string[]): {
  allergens: AllergenCode[];
  diet: DietCode[];
} {
  const allergens: AllergenCode[] = [];
  const diet: DietCode[] = [];
  for (const t of tags) {
    if (ALLERGEN_SET.has(t)) allergens.push(t as AllergenCode);
    else if (DIET_SET.has(t)) diet.push(t as DietCode);
  }
  return { allergens, diet };
}

// Bilingual field labels (nl/en) for the dietary picker.
export const ALLERGEN_LABELS: Record<AllergenCode, { nl: string; en: string }> = {
  contains_gluten: { nl: 'Bevat gluten', en: 'Contains gluten' },
  contains_dairy: { nl: 'Bevat zuivel', en: 'Contains dairy' },
  contains_egg: { nl: 'Bevat ei', en: 'Contains egg' },
  contains_nuts: { nl: 'Bevat noten', en: 'Contains tree nuts' },
  contains_peanuts: { nl: 'Bevat pinda', en: 'Contains peanuts' },
  contains_soy: { nl: 'Bevat soja', en: 'Contains soy' },
  contains_fish: { nl: 'Bevat vis', en: 'Contains fish' },
  contains_shellfish: { nl: 'Bevat schaaldieren', en: 'Contains shellfish' },
  contains_sesame: { nl: 'Bevat sesam', en: 'Contains sesame' },
  contains_mustard: { nl: 'Bevat mosterd', en: 'Contains mustard' },
  contains_alcohol: { nl: 'Bevat alcohol', en: 'Contains alcohol' },
  spicy: { nl: 'Pittig', en: 'Spicy' },
};

export const DIET_LABELS: Record<DietCode, { nl: string; en: string }> = {
  vegan: { nl: 'Vegan', en: 'Vegan' },
  vegetarian: { nl: 'Vegetarisch', en: 'Vegetarian' },
  halal: { nl: 'Halal', en: 'Halal' },
  kosher: { nl: 'Kosher', en: 'Kosher' },
  gluten_free: { nl: 'Glutenvrij', en: 'Gluten-free' },
};

export function formatVatRateBp(bp: number): string {
  return `${Math.round(bp / 100)}%`;
}

export function isAlcoholVatMismatch(
  dietaryTags: readonly string[],
  vatRateBp: number,
): boolean {
  return dietaryTags.includes('contains_alcohol') && vatRateBp === VAT_LOW_BP;
}
