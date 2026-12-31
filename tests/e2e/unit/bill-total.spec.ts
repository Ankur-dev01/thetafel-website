// Pure checks for a table's bill after an order is cancelled (no browser or DB).
import { test, expect } from '@playwright/test'
import { isOffBill, sumTabOrders } from '../../../lib/orders/billTotal'

test.describe('bill total', () => {
  test('a cancelled order comes off the bill', () => {
    expect(
      sumTabOrders([
        { status: 'served', total_cents: 3625 },
        { status: 'cancelled', total_cents: 3825 },
      ]),
    ).toBe(3625)
  })

  test('a refunded order comes off the bill too', () => {
    expect(sumTabOrders([{ status: 'refunded', total_cents: 900 }, { status: 'ready', total_cents: 450 }])).toBe(450)
  })

  test('a bill with only cancelled orders, or none, is zero', () => {
    expect(sumTabOrders([{ status: 'cancelled', total_cents: 3825 }])).toBe(0)
    expect(sumTabOrders([])).toBe(0)
  })

  test('every other status stays on the bill', () => {
    for (const status of ['pending', 'confirmed', 'preparing', 'ready', 'served', 'completed']) {
      expect(isOffBill(status)).toBe(false)
    }
  })
})
