// Logic checks for lib/restaurants/assignSlug.ts against an in-memory fake of the
// Supabase client (only the query-builder surface the module uses). No network, no DB.
import { test, expect } from '@playwright/test'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  changeRestaurantSlug,
  ensureReadableSlug,
  lookupHistoricalSlug,
  ownerSlugCooldownEnds,
  pickAvailableSlug,
  sweepDraftSlugs,
} from '../../../lib/restaurants/assignSlug'

type Row = Record<string, unknown>
type Db = Record<string, Row[]>

function fakeAdmin(db: Db, hooks: { failRestaurantUpdate?: 'unique' | 'error' } = {}): SupabaseClient {
  class Q {
    private filters: ((r: Row) => boolean)[] = []
    private mode: 'select' | 'update' | 'delete' | 'upsert' | 'insert' = 'select'
    private payload: Row = {}
    private upsertOpts: { onConflict?: string; ignoreDuplicates?: boolean } = {}
    private cols = '*'
    private orderBy: { col: string; asc: boolean } | null = null
    private max = Infinity
    constructor(private table: string) {}

    select(cols = '*') { this.cols = cols; return this }
    insert(row: Row) { this.mode = 'insert'; this.payload = row; return this }
    upsert(row: Row, opts: { onConflict?: string; ignoreDuplicates?: boolean }) { this.mode = 'upsert'; this.payload = row; this.upsertOpts = opts; return this }
    update(vals: Row) { this.mode = 'update'; this.payload = vals; return this }
    delete() { this.mode = 'delete'; return this }
    eq(col: string, val: unknown) {
      this.filters.push((r) => (col.includes('->>') ? (r[col.split('->>')[0]] as Row | undefined)?.[col.split('->>')[1]] === val : r[col] === val))
      return this
    }
    in(col: string, vals: unknown[]) { this.filters.push((r) => vals.includes(r[col])); return this }
    like(col: string, pattern: string) {
      const prefix = pattern.replace(/%$/, '')
      this.filters.push((r) => String(r[col]).startsWith(prefix))
      return this
    }
    gte(col: string, val: string) { this.filters.push((r) => String(r[col]) >= val); return this }
    order(col: string, o: { ascending: boolean }) { this.orderBy = { col, asc: o.ascending }; return this }
    limit(n: number) { this.max = n; return this }
    maybeSingle() { return this.run().then((res) => ({ data: (res.data as Row[] | null)?.[0] ?? null, error: res.error })) }
    then(resolve: (v: { data: unknown; error: unknown }) => unknown) { return this.run().then(resolve) }

    private matches() { return (db[this.table] ?? []).filter((r) => this.filters.every((f) => f(r))) }

    private async run(): Promise<{ data: unknown; error: unknown }> {
      const rows = (db[this.table] ??= [])
      if (this.mode === 'insert') { rows.push({ created_at: new Date().toISOString(), ...this.payload }); return { data: null, error: null } }
      if (this.mode === 'upsert') {
        const key = this.upsertOpts.onConflict ?? 'id'
        const exists = rows.some((r) => r[key] === this.payload[key])
        if (!exists) rows.push({ created_at: new Date().toISOString(), ...this.payload })
        else if (!this.upsertOpts.ignoreDuplicates) Object.assign(rows.find((r) => r[key] === this.payload[key])!, this.payload)
        return { data: null, error: null }
      }
      if (this.mode === 'delete') {
        const hit = new Set(this.matches())
        db[this.table] = rows.filter((r) => !hit.has(r))
        return { data: null, error: null }
      }
      if (this.mode === 'update') {
        if (this.table === 'restaurants' && hooks.failRestaurantUpdate === 'unique') {
          return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } }
        }
        if (this.table === 'restaurants' && hooks.failRestaurantUpdate === 'error') {
          return { data: null, error: { code: 'XX000', message: 'boom' } }
        }
        const hit = this.matches()
        if (this.table === 'restaurants' && 'slug' in this.payload && rows.some((r) => r.slug === this.payload.slug && !hit.includes(r))) {
          return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } }
        }
        for (const r of hit) Object.assign(r, this.payload)
        return { data: hit.map((r) => ({ id: r.id })), error: null }
      }
      let out = this.matches()
      if (this.orderBy) {
        const { col, asc } = this.orderBy
        out = [...out].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1) * (asc ? 1 : -1))
      }
      out = out.slice(0, this.max)
      if (this.cols.includes('restaurants(slug)')) {
        out = out.map((r) => ({ ...r, restaurants: (db.restaurants ?? []).find((x) => x.id === r.restaurant_id) ?? null }))
      }
      return { data: out, error: null }
    }
  }
  return { from: (t: string) => new Q(t) } as unknown as SupabaseClient
}

const R1 = { id: 'r1', slug: 'draft-aaaaaaaaaaaaaaaa', status: 'live', display_name: 'OTS', legal_name: 'OTS BV', name: 'x', legal_address_city: 'Eindhoven' }
const R2 = { id: 'r2', slug: 'ots-eindhoven', status: 'live', display_name: 'OTS', legal_name: null, name: 'x', legal_address_city: 'Eindhoven' }

test.describe('changeRestaurantSlug', () => {
  test('happy path: old slug → history, slug updated, audited, cache callback', async () => {
    const db: Db = { restaurants: [{ ...R1 }], restaurant_slug_history: [], dashboard_audit_logs: [] }
    const changed: string[][] = []
    const res = await changeRestaurantSlug(fakeAdmin(db), {
      restaurantId: 'r1', newSlug: 'ots-eindhoven', source: 'owner', staffId: 's1',
      onChanged: (o, n) => changed.push([o, n]),
    })
    expect(res).toEqual({ ok: true, oldSlug: 'draft-aaaaaaaaaaaaaaaa', newSlug: 'ots-eindhoven' })
    expect(db.restaurants[0].slug).toBe('ots-eindhoven')
    expect(db.restaurant_slug_history).toMatchObject([{ old_slug: 'draft-aaaaaaaaaaaaaaaa', restaurant_id: 'r1' }])
    expect(db.dashboard_audit_logs).toMatchObject([
      { restaurant_id: 'r1', staff_id: 's1', event_type: 'restaurant.slug_changed', event_data: { old_slug: 'draft-aaaaaaaaaaaaaaaa', new_slug: 'ots-eindhoven', source: 'owner' } },
    ])
    expect(changed).toEqual([['draft-aaaaaaaaaaaaaaaa', 'ots-eindhoven']])
  })

  test('refuses a slug that is another restaurant\'s current slug', async () => {
    const db: Db = { restaurants: [{ ...R1 }, { ...R2 }], restaurant_slug_history: [], dashboard_audit_logs: [] }
    const res = await changeRestaurantSlug(fakeAdmin(db), { restaurantId: 'r1', newSlug: 'ots-eindhoven', source: 'owner' })
    expect(res).toEqual({ ok: false, reason: 'taken' })
    expect(db.restaurants[0].slug).toBe('draft-aaaaaaaaaaaaaaaa')
    expect(db.restaurant_slug_history).toEqual([])
    expect(db.dashboard_audit_logs).toEqual([])
  })

  test('refuses a slug that is another restaurant\'s OLD slug (history)', async () => {
    const db: Db = {
      restaurants: [{ ...R1 }, { ...R2, slug: 'something-else' }],
      restaurant_slug_history: [{ old_slug: 'ots-eindhoven', restaurant_id: 'r2' }],
      dashboard_audit_logs: [],
    }
    const res = await changeRestaurantSlug(fakeAdmin(db), { restaurantId: 'r1', newSlug: 'ots-eindhoven', source: 'owner' })
    expect(res).toEqual({ ok: false, reason: 'taken' })
    expect(db.restaurants[0].slug).toBe('draft-aaaaaaaaaaaaaaaa')
  })

  test('a lost race (unique violation on update) rolls the history row back', async () => {
    const db: Db = { restaurants: [{ ...R1 }], restaurant_slug_history: [], dashboard_audit_logs: [] }
    const res = await changeRestaurantSlug(fakeAdmin(db, { failRestaurantUpdate: 'unique' }), {
      restaurantId: 'r1', newSlug: 'ots-eindhoven', source: 'owner',
    })
    expect(res).toEqual({ ok: false, reason: 'taken' })
    expect(db.restaurant_slug_history).toEqual([])
    expect(db.restaurants[0].slug).toBe('draft-aaaaaaaaaaaaaaaa')
  })

  test('any other update failure also rolls the history row back', async () => {
    const db: Db = { restaurants: [{ ...R1 }], restaurant_slug_history: [], dashboard_audit_logs: [] }
    const res = await changeRestaurantSlug(fakeAdmin(db, { failRestaurantUpdate: 'error' }), {
      restaurantId: 'r1', newSlug: 'ots-eindhoven', source: 'owner',
    })
    expect(res).toEqual({ ok: false, reason: 'db_error' })
    expect(db.restaurant_slug_history).toEqual([])
  })

  test('renaming back to an own old slug drops the shadowing history row and keeps the other', async () => {
    const db: Db = {
      restaurants: [{ ...R1, slug: 'ots-eindhoven' }],
      restaurant_slug_history: [{ old_slug: 'ots-oud', restaurant_id: 'r1' }],
      dashboard_audit_logs: [],
    }
    const res = await changeRestaurantSlug(fakeAdmin(db), { restaurantId: 'r1', newSlug: 'ots-oud', source: 'owner' })
    expect(res.ok).toBe(true)
    expect(db.restaurants[0].slug).toBe('ots-oud')
    expect(db.restaurant_slug_history.map((h) => h.old_slug)).toEqual(['ots-eindhoven'])
  })

  test('reserved words, draft prefix and bad shapes are rejected before any write', async () => {
    const db: Db = { restaurants: [{ ...R1 }], restaurant_slug_history: [], dashboard_audit_logs: [] }
    const admin = fakeAdmin(db)
    expect(await changeRestaurantSlug(admin, { restaurantId: 'r1', newSlug: 'dashboard', source: 'owner' })).toEqual({ ok: false, reason: 'reserved' })
    expect(await changeRestaurantSlug(admin, { restaurantId: 'r1', newSlug: 'draft-1234', source: 'owner' })).toEqual({ ok: false, reason: 'draft_prefix' })
    expect(await changeRestaurantSlug(admin, { restaurantId: 'r1', newSlug: 'Has Space', source: 'owner' })).toEqual({ ok: false, reason: 'invalid_chars' })
    expect(db.restaurant_slug_history).toEqual([])
    expect(db.restaurants[0].slug).toBe('draft-aaaaaaaaaaaaaaaa')
  })

  test('same slug is a no-op', async () => {
    const db: Db = { restaurants: [{ ...R2 }], restaurant_slug_history: [], dashboard_audit_logs: [] }
    expect(await changeRestaurantSlug(fakeAdmin(db), { restaurantId: 'r2', newSlug: 'ots-eindhoven', source: 'owner' })).toEqual({ ok: false, reason: 'unchanged' })
  })
})

test.describe('pickAvailableSlug', () => {
  test('numbers past current slugs AND history entries of other restaurants', async () => {
    const db: Db = {
      restaurants: [{ ...R1 }, { ...R2 }],
      restaurant_slug_history: [{ old_slug: 'ots-eindhoven-2', restaurant_id: 'r9' }],
    }
    expect(await pickAvailableSlug(fakeAdmin(db), 'ots-eindhoven', 'r1')).toBe('ots-eindhoven-3')
    expect(await pickAvailableSlug(fakeAdmin(db), 'fresh-name', 'r1')).toBe('fresh-name')
  })
  test('own current slug and own history do not count as taken', async () => {
    const db: Db = {
      restaurants: [{ ...R2 }],
      restaurant_slug_history: [{ old_slug: 'ots-eindhoven-2', restaurant_id: 'r2' }],
    }
    expect(await pickAvailableSlug(fakeAdmin(db), 'ots-eindhoven', 'r2')).toBe('ots-eindhoven')
  })
  test('a reserved base never comes out', async () => {
    expect(await pickAvailableSlug(fakeAdmin({ restaurants: [], restaurant_slug_history: [] }), 'dashboard', null)).toBe('dashboard-2')
  })
})

test.describe('go-live / backfill', () => {
  test('a live restaurant with a draft slug gets display name + city', async () => {
    const db: Db = { restaurants: [{ ...R1 }], restaurant_slug_history: [], dashboard_audit_logs: [] }
    const res = await ensureReadableSlug(fakeAdmin(db), 'r1')
    expect(res).toEqual({ ok: true, oldSlug: 'draft-aaaaaaaaaaaaaaaa', newSlug: 'ots-eindhoven' })
    expect(db.dashboard_audit_logs).toMatchObject([{ event_data: { source: 'go_live' } }])
  })
  test('not live, already readable, or the e2e fixture → untouched', async () => {
    const db: Db = {
      restaurants: [
        { ...R1, id: 'a', status: 'pending_review' },
        { ...R2, id: 'b' },
        { ...R1, id: 'c', slug: '_e2e_test_restaurant' },
      ],
      restaurant_slug_history: [], dashboard_audit_logs: [],
    }
    const admin = fakeAdmin(db)
    for (const id of ['a', 'b', 'c']) expect(await ensureReadableSlug(admin, id)).toEqual({ ok: false, reason: 'skipped' })
    expect(db.restaurants.map((r) => r.slug)).toEqual(['draft-aaaaaaaaaaaaaaaa', 'ots-eindhoven', '_e2e_test_restaurant'])
    expect(db.restaurant_slug_history).toEqual([])
  })
  test('two restaurants with the same name and city get -2', async () => {
    const db: Db = {
      restaurants: [{ ...R1 }, { ...R1, id: 'r3', slug: 'draft-bbbbbbbbbbbbbbbb' }],
      restaurant_slug_history: [], dashboard_audit_logs: [],
    }
    const entries = await sweepDraftSlugs(fakeAdmin(db), { source: 'backfill' })
    expect(entries.map((e) => [e.oldSlug, e.newSlug, e.result])).toEqual([
      ['draft-aaaaaaaaaaaaaaaa', 'ots-eindhoven', 'changed'],
      ['draft-bbbbbbbbbbbbbbbb', 'ots-eindhoven-2', 'changed'],
    ])
    expect(db.restaurant_slug_history).toHaveLength(2)
  })
  test('dry run writes nothing', async () => {
    const db: Db = { restaurants: [{ ...R1 }], restaurant_slug_history: [], dashboard_audit_logs: [] }
    const entries = await sweepDraftSlugs(fakeAdmin(db), { dryRun: true })
    expect(entries).toMatchObject([{ newSlug: 'ots-eindhoven', result: 'dry_run' }])
    expect(db.restaurants[0].slug).toBe('draft-aaaaaaaaaaaaaaaa')
    expect(db.restaurant_slug_history).toEqual([])
  })
})

test.describe('owner cooldown + history lookup', () => {
  const day = 86_400_000
  test('only owner edits inside 30 days block a new change', async () => {
    const audit = (source: string, ageDays: number) => ({
      restaurant_id: 'r1', event_type: 'restaurant.slug_changed', event_data: { source },
      created_at: new Date(Date.now() - ageDays * day).toISOString(),
    })
    const none: Db = { dashboard_audit_logs: [audit('go_live', 1), audit('backfill', 2)] }
    expect(await ownerSlugCooldownEnds(fakeAdmin(none), 'r1')).toBeNull()

    const old: Db = { dashboard_audit_logs: [audit('owner', 31)] }
    expect(await ownerSlugCooldownEnds(fakeAdmin(old), 'r1')).toBeNull()

    const recent: Db = { dashboard_audit_logs: [audit('owner', 10)] }
    const ends = await ownerSlugCooldownEnds(fakeAdmin(recent), 'r1')
    expect(ends).not.toBeNull()
    expect(Math.round((ends!.getTime() - Date.now()) / day)).toBe(20)

    const other: Db = { dashboard_audit_logs: [{ ...audit('owner', 1), restaurant_id: 'someone-else' }] }
    expect(await ownerSlugCooldownEnds(fakeAdmin(other), 'r1')).toBeNull()
  })

  test('lookupHistoricalSlug resolves old → current, never to itself', async () => {
    const db: Db = {
      restaurants: [{ ...R2 }],
      restaurant_slug_history: [
        { old_slug: 'draft-aaaaaaaaaaaaaaaa', restaurant_id: 'r2' },
        { old_slug: 'ots-eindhoven', restaurant_id: 'r2' },
      ],
    }
    const admin = fakeAdmin(db)
    expect(await lookupHistoricalSlug(admin, 'draft-aaaaaaaaaaaaaaaa')).toBe('ots-eindhoven')
    expect(await lookupHistoricalSlug(admin, 'ots-eindhoven')).toBeNull()
    expect(await lookupHistoricalSlug(admin, 'never-heard-of-it')).toBeNull()
  })
})
