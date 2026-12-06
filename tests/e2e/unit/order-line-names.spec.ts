// Pure-function checks: order lines and top dishes show English dish names in
// English, and fall back to the Dutch snapshot. No browser, no DB.
import { test, expect } from '@playwright/test'
import { nameEnFromEmbed, orderLineName } from '../../../lib/orders/lineName'
import { computeTopDishes, type InsightOrder } from '../../../lib/dashboard/insights/compute'

test.describe('orderLineName', () => {
  test('English when the page is English and an English name exists', () => {
    expect(orderLineName({ name_snapshot: 'Kaassoufflé', name_en: 'Cheese soufflé' }, 'en')).toBe('Cheese soufflé')
  })
  test('Dutch snapshot in Dutch, or when there is no English name', () => {
    expect(orderLineName({ name_snapshot: 'Kaassoufflé', name_en: 'Cheese soufflé' }, 'nl')).toBe('Kaassoufflé')
    expect(orderLineName({ name_snapshot: 'Kaassoufflé', name_en: null }, 'en')).toBe('Kaassoufflé')
    expect(orderLineName({ name_snapshot: 'Kaassoufflé', name_en: '   ' }, 'en')).toBe('Kaassoufflé')
    expect(orderLineName({ name_snapshot: 'Kaassoufflé' }, undefined)).toBe('Kaassoufflé')
  })
})

test.describe('nameEnFromEmbed', () => {
  test('reads object and array embeds, null otherwise', () => {
    expect(nameEnFromEmbed({ name_en: 'Fries' })).toBe('Fries')
    expect(nameEnFromEmbed([{ name_en: 'Fries' }])).toBe('Fries')
    expect(nameEnFromEmbed({ name_en: null })).toBeNull()
    expect(nameEnFromEmbed(null)).toBeNull()
  })
})

test.describe('computeTopDishes locale', () => {
  const orders: InsightOrder[] = [
    {
      order_type: 'qr',
      status: 'completed',
      created_at: '2026-12-01T12:00:00Z',
      table_id: null,
      total_cents: 1000,
      vat_cents: 0,
      spend_cents: 1000,
      items: [
        { menu_item_id: 'a', name_snapshot: 'Patat', name_en: 'Fries', quantity: 2, line_total_cents: 600 },
        { menu_item_id: 'b', name_snapshot: 'Bitterballen', name_en: null, quantity: 1, line_total_cents: 400 },
      ],
    } as InsightOrder,
  ]
  test('English names in English, Dutch by default', () => {
    expect(computeTopDishes(orders, 'en').top.map((d) => d.name)).toEqual(['Fries', 'Bitterballen'])
    expect(computeTopDishes(orders).top.map((d) => d.name)).toEqual(['Patat', 'Bitterballen'])
  })
})
