/**
 * One-off backfill (LAUNCH-2): live restaurants that still have a `draft-…` link
 * get a readable slug (display name + city). The old slug goes into
 * restaurant_slug_history, so every link already sent or printed keeps working
 * (308 redirect in proxy.ts). `_e2e_test_restaurant` never starts with `draft-`
 * and is never touched.
 *
 * Usage (dry run is the default and writes nothing):
 *   npx tsx --env-file=.env.local scripts/backfill-readable-slugs.ts
 *   npx tsx --env-file=.env.local scripts/backfill-readable-slugs.ts --apply
 *
 * Safe to re-run: restaurants that already have a readable slug are skipped.
 */

import { createClient } from '@supabase/supabase-js'
import { sweepDraftSlugs } from '../lib/restaurants/assignSlug'

async function main() {
  const apply = process.argv.includes('--apply')
  const url = process.env.NEXT_PUBLIC_SUPABASE_PROD_URL
  const key = process.env.SUPABASE_PROD_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_PROD_URL / SUPABASE_PROD_SERVICE_ROLE_KEY missing (use --env-file=.env.local)')

  const admin = createClient(url, key, { auth: { persistSession: false } })
  const entries = await sweepDraftSlugs(admin, { source: 'backfill', dryRun: !apply })

  console.log(apply ? 'APPLIED' : 'DRY RUN (nothing written; pass --apply to write)')
  console.log('old slug → new slug')
  for (const e of entries) {
    console.log(`${e.oldSlug} → ${e.newSlug ?? '(none)'}   [${e.result}]`)
  }
  console.log(`${entries.length} restaurant(s)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
