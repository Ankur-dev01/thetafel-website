// In-memory stand-in for the Supabase service-role client: just the query-builder surface the
// unit specs need (select/insert/upsert/update/delete with eq/in/is/like/gte/order/limit,
// maybeSingle, an embedded `restaurants(slug)` select). No network, no DB.
import type { SupabaseClient } from '@supabase/supabase-js'

export type Row = Record<string, unknown>
export type Db = Record<string, Row[]>

export type FakeHooks = { failRestaurantUpdate?: 'unique' | 'error' }

export function fakeAdmin(db: Db, hooks: FakeHooks = {}): SupabaseClient {
  class Q {
    private filters: ((r: Row) => boolean)[] = []
    private mode: 'select' | 'update' | 'delete' | 'upsert' | 'insert' = 'select'
    private payload: Row = {}
    private upsertOpts: { onConflict?: string; ignoreDuplicates?: boolean } = {}
    private cols = '*'
    private orderBy: { col: string; asc: boolean } | null = null
    private max = Infinity
    constructor(private table: string) {}

    select(cols = '*') {
      this.cols = cols
      return this
    }
    insert(row: Row) {
      this.mode = 'insert'
      this.payload = row
      return this
    }
    upsert(row: Row, opts: { onConflict?: string; ignoreDuplicates?: boolean }) {
      this.mode = 'upsert'
      this.payload = row
      this.upsertOpts = opts
      return this
    }
    update(vals: Row) {
      this.mode = 'update'
      this.payload = vals
      return this
    }
    delete() {
      this.mode = 'delete'
      return this
    }
    eq(col: string, val: unknown) {
      this.filters.push((r) =>
        col.includes('->>') ? (r[col.split('->>')[0]] as Row | undefined)?.[col.split('->>')[1]] === val : r[col] === val,
      )
      return this
    }
    in(col: string, vals: unknown[]) {
      this.filters.push((r) => vals.includes(r[col]))
      return this
    }
    is(col: string, val: null) {
      this.filters.push((r) => (r[col] ?? null) === val)
      return this
    }
    like(col: string, pattern: string) {
      const prefix = pattern.replace(/%$/, '')
      this.filters.push((r) => String(r[col]).startsWith(prefix))
      return this
    }
    gte(col: string, val: string) {
      this.filters.push((r) => String(r[col]) >= val)
      return this
    }
    order(col: string, o: { ascending: boolean }) {
      this.orderBy = { col, asc: o.ascending }
      return this
    }
    limit(n: number) {
      this.max = n
      return this
    }
    maybeSingle() {
      return this.run().then((res) => ({ data: (res.data as Row[] | null)?.[0] ?? null, error: res.error }))
    }
    then(resolve: (v: { data: unknown; error: unknown }) => unknown) {
      return this.run().then(resolve)
    }

    private matches() {
      return (db[this.table] ?? []).filter((r) => this.filters.every((f) => f(r)))
    }

    private async run(): Promise<{ data: unknown; error: unknown }> {
      const rows = (db[this.table] ??= [])
      if (this.mode === 'insert') {
        rows.push({ created_at: new Date().toISOString(), ...this.payload })
        return { data: null, error: null }
      }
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
