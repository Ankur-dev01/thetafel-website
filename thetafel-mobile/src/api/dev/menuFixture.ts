// ⚠ DEV-ONLY FIXTURE — NOT PRODUCTION DATA.
//
// Used only when the live GET /api/dashboard/menu returns UNAUTHENTICATED
// or NOT_FOUND (the endpoint doesn't exist yet — Phase 9.1). Mutations
// never touch this fixture; every save/toggle/reorder still hits the real
// endpoint, so a 401 from production surfaces "Not connected to production
// yet." (identical semantics as Phase 6/7/8).

import type {
  MenuCategory,
  MenuItem,
  MenuItemVariant,
  MenuPayload,
} from '@/lib/menu/types';

// UUIDs so ItemPatch validation (UUID_RE) is happy if you edit a fixture
// item and try to Save — the request will still 401, but the client-side
// validation shouldn't reject the shape.
const CAT_STARTERS = 'aaaaaaaa-0001-4000-8000-000000000001';
const CAT_MAINS = 'aaaaaaaa-0001-4000-8000-000000000002';
const CAT_DESSERTS = 'aaaaaaaa-0001-4000-8000-000000000003';
const CAT_DRINKS = 'aaaaaaaa-0001-4000-8000-000000000004';

const ITEM = (n: number) => `bbbbbbbb-0002-4000-8000-${String(n).padStart(12, '0')}`;
const VARIANT = (n: number) =>
  `cccccccc-0003-4000-8000-${String(n).padStart(12, '0')}`;

export function makeMenuFixture(): MenuPayload {
  const categories: MenuCategory[] = [
    {
      id: CAT_STARTERS,
      name_nl: 'FIXTURE · Voorgerechten',
      name_en: 'FIXTURE · Starters',
      display_order: 0,
      window_start: null,
      window_end: null,
      visible_takeaway: true,
      visible_qr: true,
      item_count: 4,
    },
    {
      id: CAT_MAINS,
      name_nl: 'FIXTURE · Hoofdgerechten',
      name_en: 'FIXTURE · Mains',
      display_order: 1,
      window_start: '17:00',
      window_end: '22:30',
      visible_takeaway: true,
      visible_qr: true,
      item_count: 5,
    },
    {
      id: CAT_DESSERTS,
      name_nl: 'FIXTURE · Nagerechten',
      name_en: 'FIXTURE · Desserts',
      display_order: 2,
      window_start: null,
      window_end: null,
      visible_takeaway: false,
      visible_qr: true,
      item_count: 3,
    },
    {
      id: CAT_DRINKS,
      name_nl: 'FIXTURE · Dranken',
      name_en: 'FIXTURE · Drinks',
      display_order: 3,
      window_start: null,
      window_end: null,
      visible_takeaway: true,
      visible_qr: true,
      item_count: 3,
    },
  ];

  const items: MenuItem[] = [
    // Starters
    fxItem({
      idx: 1,
      category_id: CAT_STARTERS,
      category_name: 'FIXTURE · Starters',
      name_nl: 'FIXTURE · Broodplank',
      name_en: 'FIXTURE · Bread board',
      description_nl: 'FIXTURE · Zuurdesem met olijfolie en Noord-Hollandse boter.',
      description_en: 'FIXTURE · Sourdough with olive oil and dairy butter.',
      price_cents: 750,
      tags: ['contains_gluten', 'contains_dairy', 'vegetarian'],
      available: true,
      visible_takeaway: true,
      visible_qr: true,
    }),
    fxItem({
      idx: 2,
      category_id: CAT_STARTERS,
      category_name: 'FIXTURE · Starters',
      name_nl: 'FIXTURE · Burrata',
      name_en: 'FIXTURE · Burrata salad',
      description_nl: 'FIXTURE · Met heirloom tomaten en basilicum.',
      description_en: 'FIXTURE · Heirloom tomatoes and basil.',
      price_cents: 1450,
      tags: ['contains_dairy', 'vegetarian', 'gluten_free'],
      available: true,
      visible_takeaway: false,
      visible_qr: true,
    }),
    fxItem({
      idx: 3,
      category_id: CAT_STARTERS,
      category_name: 'FIXTURE · Starters',
      name_nl: 'FIXTURE · Ceviche van kabeljauw',
      name_en: 'FIXTURE · Cod ceviche',
      description_nl: 'FIXTURE · Yuzu, koriander, chipotle.',
      description_en: 'FIXTURE · Yuzu, coriander, chipotle.',
      price_cents: 1650,
      tags: ['contains_fish', 'spicy', 'gluten_free'],
      available: true,
      visible_takeaway: true,
      visible_qr: true,
    }),
    fxItem({
      idx: 4,
      category_id: CAT_STARTERS,
      category_name: 'FIXTURE · Starters',
      name_nl: 'FIXTURE · Gefrituurde inktvis',
      name_en: 'FIXTURE · Fried squid',
      description_nl: 'FIXTURE · Met citroenmayonaise.',
      description_en: 'FIXTURE · With lemon mayo.',
      price_cents: 1350,
      tags: ['contains_shellfish', 'contains_egg', 'contains_gluten'],
      available: false,
      visible_takeaway: true,
      visible_qr: true,
    }),
    // Mains
    fxItem({
      idx: 5,
      category_id: CAT_MAINS,
      category_name: 'FIXTURE · Mains',
      name_nl: 'FIXTURE · Wagyu-hamburger',
      name_en: 'FIXTURE · Wagyu burger',
      description_nl: 'FIXTURE · Brioche, cheddar, augurken, patat.',
      description_en: 'FIXTURE · Brioche, cheddar, pickles, fries.',
      price_cents: 2450,
      tags: ['contains_gluten', 'contains_dairy'],
      available: true,
      visible_takeaway: true,
      visible_qr: true,
    }),
    fxItem({
      idx: 6,
      category_id: CAT_MAINS,
      category_name: 'FIXTURE · Mains',
      name_nl: 'FIXTURE · Risotto pompoen',
      name_en: 'FIXTURE · Pumpkin risotto',
      description_nl: 'FIXTURE · Salie, hazelnoot, Parmezaan.',
      description_en: 'FIXTURE · Sage, hazelnut, Parmesan.',
      price_cents: 2200,
      tags: ['contains_dairy', 'contains_nuts', 'vegetarian', 'gluten_free'],
      available: true,
      visible_takeaway: true,
      visible_qr: true,
    }),
    fxItem({
      idx: 7,
      category_id: CAT_MAINS,
      category_name: 'FIXTURE · Mains',
      name_nl: 'FIXTURE · Zeebaars in korst',
      name_en: 'FIXTURE · Salt-crusted sea bass',
      description_nl: 'FIXTURE · Voor twee, gepresenteerd aan tafel.',
      description_en: 'FIXTURE · For two, presented at the table.',
      price_cents: 5900,
      tags: ['contains_fish', 'gluten_free'],
      available: true,
      visible_takeaway: false,
      visible_qr: true,
    }),
    fxItem({
      idx: 8,
      category_id: CAT_MAINS,
      category_name: 'FIXTURE · Mains',
      name_nl: 'FIXTURE · Sate babi',
      name_en: 'FIXTURE · Pork satay',
      description_nl: 'FIXTURE · Pindasaus, kroepoek, atjar.',
      description_en: 'FIXTURE · Peanut sauce, kroepoek, pickles.',
      price_cents: 2150,
      tags: ['contains_peanuts', 'contains_soy', 'spicy'],
      available: true,
      visible_takeaway: true,
      visible_qr: true,
    }),
    fxItem({
      idx: 9,
      category_id: CAT_MAINS,
      category_name: 'FIXTURE · Mains',
      name_nl: 'FIXTURE · Rode-linzencurry',
      name_en: 'FIXTURE · Red lentil curry',
      description_nl: 'FIXTURE · Rijst, papadum, munt-yoghurt.',
      description_en: 'FIXTURE · Rice, papadum, mint yoghurt.',
      price_cents: 1850,
      tags: ['vegan', 'gluten_free', 'spicy'],
      available: true,
      visible_takeaway: true,
      visible_qr: true,
    }),
    // Desserts
    fxItem({
      idx: 10,
      category_id: CAT_DESSERTS,
      category_name: 'FIXTURE · Desserts',
      name_nl: 'FIXTURE · Chocolade fondant',
      name_en: 'FIXTURE · Chocolate fondant',
      description_nl: 'FIXTURE · Warm van binnen, vanille-ijs.',
      description_en: 'FIXTURE · Warm centre, vanilla ice cream.',
      price_cents: 950,
      tags: ['contains_gluten', 'contains_dairy', 'contains_egg', 'vegetarian'],
      available: true,
      visible_takeaway: false,
      visible_qr: true,
    }),
    fxItem({
      idx: 11,
      category_id: CAT_DESSERTS,
      category_name: 'FIXTURE · Desserts',
      name_nl: 'FIXTURE · Sorbet drieluik',
      name_en: 'FIXTURE · Sorbet trio',
      description_nl: 'FIXTURE · Framboos, mango, citroen.',
      description_en: 'FIXTURE · Raspberry, mango, lemon.',
      price_cents: 850,
      tags: ['vegan', 'gluten_free'],
      available: true,
      visible_takeaway: false,
      visible_qr: true,
    }),
    fxItem({
      idx: 12,
      category_id: CAT_DESSERTS,
      category_name: 'FIXTURE · Desserts',
      name_nl: 'FIXTURE · Kaasplank',
      name_en: 'FIXTURE · Cheese board',
      description_nl: 'FIXTURE · Drie kazen, crackers, kweeperengelei.',
      description_en: 'FIXTURE · Three cheeses, crackers, quince.',
      price_cents: 1650,
      tags: ['contains_dairy', 'contains_gluten', 'vegetarian'],
      available: false,
      visible_takeaway: false,
      visible_qr: true,
    }),
    // Drinks — one with high VAT (alcohol)
    fxItem({
      idx: 13,
      category_id: CAT_DRINKS,
      category_name: 'FIXTURE · Drinks',
      name_nl: 'FIXTURE · IPA van de tap',
      name_en: 'FIXTURE · Draft IPA',
      description_nl: 'FIXTURE · Lokaal gebrouwen, 5,8%.',
      description_en: 'FIXTURE · Local brew, 5.8%.',
      price_cents: 650,
      vat_rate_bp: 2100,
      tags: ['contains_alcohol', 'contains_gluten'],
      available: true,
      visible_takeaway: false,
      visible_qr: true,
    }),
    fxItem({
      idx: 14,
      category_id: CAT_DRINKS,
      category_name: 'FIXTURE · Drinks',
      name_nl: 'FIXTURE · Espresso',
      name_en: 'FIXTURE · Espresso',
      description_nl: 'FIXTURE · Enkelvoudig.',
      description_en: 'FIXTURE · Single shot.',
      price_cents: 320,
      tags: [],
      available: true,
      visible_takeaway: true,
      visible_qr: true,
    }),
    fxItem({
      idx: 15,
      category_id: CAT_DRINKS,
      category_name: 'FIXTURE · Drinks',
      name_nl: 'FIXTURE · Bruiswater',
      name_en: 'FIXTURE · Sparkling water',
      description_nl: 'FIXTURE · 500 ml.',
      description_en: 'FIXTURE · 500 ml.',
      price_cents: 380,
      tags: ['vegan'],
      available: true,
      visible_takeaway: true,
      visible_qr: true,
    }),
  ];

  // At least one variant — on the wagyu burger.
  const variants: MenuItemVariant[] = [
    {
      id: VARIANT(1),
      item_id: ITEM(5),
      name_nl: 'FIXTURE · Extra cheddar',
      price_delta_cents: 150,
      created_at: new Date().toISOString(),
    },
    {
      id: VARIANT(2),
      item_id: ITEM(5),
      name_nl: 'FIXTURE · Zonder brood',
      price_delta_cents: -200,
      created_at: new Date().toISOString(),
    },
    {
      id: VARIANT(3),
      item_id: ITEM(6),
      name_nl: 'FIXTURE · Kleine portie',
      price_delta_cents: -400,
      created_at: new Date().toISOString(),
    },
  ];

  const totals = {
    categories: categories.length,
    items: items.length,
    unavailable: items.filter((i) => !i.available).length,
  };

  return { categories, items, variants, totals };
}

// ─── helper ────────────────────────────────────────────────────────────────

type FxItemIn = {
  idx: number;
  category_id: string;
  category_name: string;
  name_nl: string;
  name_en: string | null;
  description_nl: string | null;
  description_en: string | null;
  price_cents: number;
  vat_rate_bp?: number;
  tags: string[];
  available: boolean;
  visible_takeaway: boolean;
  visible_qr: boolean;
};

function fxItem(i: FxItemIn): MenuItem {
  return {
    id: ITEM(i.idx),
    category_id: i.category_id,
    category_name: i.category_name,
    name_nl: i.name_nl,
    name_en: i.name_en,
    description_nl: i.description_nl,
    description_en: i.description_en,
    price_cents: i.price_cents,
    currency: 'EUR',
    vat_rate_bp: i.vat_rate_bp ?? 900,
    dietary_tags: i.tags,
    available: i.available,
    visible_takeaway: i.visible_takeaway,
    visible_qr: i.visible_qr,
    // No fixture image URL — the UI renders a photo-less placeholder rather
    // than pointing at a real restaurant photo (would imply live data).
    photo_url: null,
    photo_path: null,
    photo_thumb_url: null,
    photo_thumb_path: null,
    display_order: i.idx,
  };
}
