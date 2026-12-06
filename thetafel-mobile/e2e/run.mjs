#!/usr/bin/env node
// thetafel-mobile/e2e/run.mjs — one command for the Maestro suite (APP-12).
//
//   npm run e2e                 # all flows
//   npm run e2e -- 03           # only flows whose file name contains "03"
//   npm run e2e -- --dry-run    # seed + push photo + clean up, no Maestro
//
// What it does:
//   1. Reads ../../.env.local (E2E_* logins, Supabase service role).
//   2. Seeds ONLY the E2E test restaurant: clears its orders/tabs, then adds
//      one pay-at-table QR order on an open tab for the fixture table.
//   3. Pushes a 2400×1800 JPEG to the device gallery (menu photo flow).
//   4. Runs `maestro test e2e/flows` with the values the flows need.
//   5. Always cleans up: the seeded order/tab, the walk-in booking + guest,
//      the menu item + its photos, and the pushed picture.
//
// It refuses to touch any restaurant but the E2E one (hard-coded id below).

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MOBILE = path.resolve(HERE, '..');
const ROOT = path.resolve(MOBILE, '..');
// Supabase client + sharp come from the website's node_modules.
const rootRequire = createRequire(path.join(ROOT, 'package.json'));

const E2E_RESTAURANT_ID = '47da4173-9b14-4079-a9b5-4efaf0096b40';
const E2E_TABLE_ID = '4d1bbbe1-a3a4-46ce-a0e9-2aed3556ad91';
const E2E_TABLE_LABEL = 'T1';
const E2E_CATEGORY_NAME = 'Voorgerechten'; // permanent E2E category
const DEVICE_PHOTO = '/sdcard/Pictures/e2e-maestro.jpg';

const DRY_RUN = process.argv.includes('--dry-run');
const filter = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '';
const runId = randomBytes(3).toString('hex');
const GUEST_NAME = `E2E Maestro ${runId}`;
const ITEM_NAME = `E2E Maestro item ${runId}`;

function fail(msg) {
  console.error(`\n[e2e] ${msg}`);
  process.exit(1);
}

function loadEnv() {
  const envFile = path.join(ROOT, '.env.local');
  if (!existsSync(envFile)) fail(`missing ${envFile}`);
  process.loadEnvFile(envFile);
  const need = [
    'NEXT_PUBLIC_SUPABASE_PROD_URL',
    'SUPABASE_PROD_SERVICE_ROLE_KEY',
    'E2E_DASHBOARD_EMAIL',
    'E2E_DASHBOARD_PASSWORD',
    'E2E_KITCHEN_EMAIL',
    'E2E_KITCHEN_PASSWORD',
  ];
  const missing = need.filter((k) => !process.env[k]);
  if (missing.length) fail(`missing in .env.local: ${missing.join(', ')}`);
}

function tool(name, envVar) {
  const bin = process.env[envVar] || name;
  const probe = spawnSync(bin, ['--version'], { shell: process.platform === 'win32' && !/\.exe$/i.test(bin), encoding: 'utf8' });
  if (probe.status !== 0) fail(`${name} not found (set ${envVar} or put it on PATH; see e2e/README.md)`);
  return bin;
}

function adb(bin, args) {
  return execFileSync(bin, args, { encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
}

function admin() {
  const { createClient } = rootRequire('@supabase/supabase-js');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_PROD_URL, process.env.SUPABASE_PROD_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

async function clearOrdersAndTabs(db) {
  const { data: orders } = await db.from('orders').select('id').eq('restaurant_id', E2E_RESTAURANT_ID);
  const ids = (orders ?? []).map((o) => o.id);
  if (ids.length) await db.from('order_items').delete().in('order_id', ids);
  await db.from('orders').delete().eq('restaurant_id', E2E_RESTAURANT_ID);
  await db.from('tabs').delete().eq('restaurant_id', E2E_RESTAURANT_ID);
}

/** A guest's pay-at-table QR order as it arrives: confirmed, on an open tab. */
async function seedQrOrder(db) {
  const openedAt = new Date(Date.now() - 5 * 60_000).toISOString();
  const { data: tab, error: tabErr } = await db
    .from('tabs')
    .insert({ restaurant_id: E2E_RESTAURANT_ID, table_id: E2E_TABLE_ID, status: 'open', opened_at: openedAt, total_cents: 1850 })
    .select('id')
    .single();
  if (tabErr) throw new Error(`tab insert: ${tabErr.message}`);
  const orderRef = `QR-${randomBytes(3).toString('hex').toUpperCase()}`;
  const { data: order, error: orderErr } = await db
    .from('orders')
    .insert({
      restaurant_id: E2E_RESTAURANT_ID,
      order_ref: orderRef,
      order_type: 'qr',
      status: 'confirmed',
      payment_status: 'open_tab',
      subtotal_cents: 1850,
      vat_cents: 0,
      total_cents: 1850,
      table_id: E2E_TABLE_ID,
      tab_id: tab.id,
      created_at: openedAt,
      updated_at: openedAt,
      magic_link_token_hash: createHash('sha256').update(randomBytes(32).toString('base64url')).digest('hex'),
    })
    .select('id')
    .single();
  if (orderErr) throw new Error(`order insert: ${orderErr.message}`);
  const { error: itemErr } = await db.from('order_items').insert({
    order_id: order.id,
    menu_item_id: null,
    name_snapshot: 'E2E Maestro soep',
    unit_price_cents: 1850,
    quantity: 1,
    line_total_cents: 1850,
  });
  if (itemErr) throw new Error(`order_items insert: ${itemErr.message}`);
  return orderRef;
}

async function cleanup(db) {
  await clearOrdersAndTabs(db);

  // Walk-in booking(s) + guest from flow 04 (unique per-run name).
  const { data: guests } = await db.from('guests').select('id').eq('full_name', GUEST_NAME);
  const guestIds = (guests ?? []).map((g) => g.id);
  if (guestIds.length) {
    const { data: bookings } = await db
      .from('bookings')
      .select('id')
      .eq('restaurant_id', E2E_RESTAURANT_ID)
      .in('guest_id', guestIds);
    const bookingIds = (bookings ?? []).map((b) => b.id);
    if (bookingIds.length) {
      await db.from('booking_tables').delete().in('booking_id', bookingIds);
      await db.from('bookings').delete().in('id', bookingIds);
    }
    await db.from('guests').delete().in('id', guestIds);
  }

  // Menu item(s) + photos from flow 05.
  const { data: items } = await db
    .from('menu_items')
    .select('id, photo_path, photo_thumb_path')
    .eq('restaurant_id', E2E_RESTAURANT_ID)
    .eq('name_nl', ITEM_NAME);
  for (const item of items ?? []) {
    const keys = [item.photo_path, item.photo_thumb_path].filter(Boolean);
    if (keys.length) await db.storage.from('menu-photos').remove(keys);
    await db.from('menu_items').delete().eq('id', item.id);
  }
}

async function main() {
  loadEnv();
  const maestro = DRY_RUN ? null : tool('maestro', 'MAESTRO_BIN');
  const adbBin = tool('adb', 'ADB_BIN');
  const devices = adb(adbBin, ['devices']).split(/\r?\n/).filter((l) => /\tdevice$/.test(l));
  if (devices.length === 0) fail('no Android device/emulator connected (adb devices)');

  const db = admin();
  const work = mkdtempSync(path.join(tmpdir(), 'tafel-e2e-'));
  const localPhoto = path.join(work, 'e2e-maestro.jpg');
  let exitCode = 1;
  try {
    console.log(`[e2e] run ${runId}: seeding the E2E test restaurant`);
    await clearOrdersAndTabs(db);
    const orderRef = await seedQrOrder(db);

    const sharp = rootRequire('sharp');
    await sharp({ create: { width: 2400, height: 1800, channels: 3, background: { r: 196, g: 92, b: 38 } } })
      .jpeg({ quality: 90 })
      .toFile(localPhoto);
    adb(adbBin, ['push', localPhoto, DEVICE_PHOTO]);
    adb(adbBin, ['shell', 'am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', `file://${DEVICE_PHOTO}`]);

    // Passed as MAESTRO_* environment variables, which Maestro exposes to the
    // flows: no logins on a command line (and no shell quoting on Windows).
    const vars = {
      MAESTRO_OWNER_EMAIL: process.env.E2E_DASHBOARD_EMAIL,
      MAESTRO_OWNER_PASSWORD: process.env.E2E_DASHBOARD_PASSWORD,
      MAESTRO_KITCHEN_EMAIL: process.env.E2E_KITCHEN_EMAIL,
      MAESTRO_KITCHEN_PASSWORD: process.env.E2E_KITCHEN_PASSWORD,
      MAESTRO_ORDER_REF: orderRef,
      MAESTRO_TABLE_LABEL: E2E_TABLE_LABEL,
      MAESTRO_GUEST_NAME: GUEST_NAME,
      MAESTRO_ITEM_NAME: ITEM_NAME,
      MAESTRO_CATEGORY_NAME: E2E_CATEGORY_NAME,
    };
    const flowsDir = path.join(HERE, 'flows');
    const target = filter
      ? readdirSync(flowsDir)
          .filter((f) => f.endsWith('.yaml') && f.includes(filter))
          .map((f) => path.join('e2e', 'flows', f))
      : [path.join('e2e', 'flows')];
    if (target.length === 0) fail(`no flow matches "${filter}"`);

    if (DRY_RUN) {
      console.log(`[e2e] dry run: seeded order ${orderRef}, photo pushed; skipping Maestro (${target.join(' ')})`);
      exitCode = 0;
    } else {
      console.log(`[e2e] maestro test ${target.join(' ')}`);
      const res = spawnSync(maestro, ['test', ...target], {
        stdio: 'inherit',
        shell: process.platform === 'win32', // maestro is a .bat there; args hold no secrets
        cwd: MOBILE,
        env: { ...process.env, ...vars },
      });
      exitCode = res.status ?? 1;
    }
  } finally {
    console.log('[e2e] cleaning up the E2E test restaurant');
    await cleanup(db).catch((err) => console.error('[e2e] cleanup failed:', err.message));
    try {
      adb(adbBin, ['shell', 'rm', '-f', DEVICE_PHOTO]);
    } catch {
      // device gone — nothing to remove
    }
    rmSync(work, { recursive: true, force: true });
  }
  process.exit(exitCode);
}

main().catch((err) => fail(err.message));
