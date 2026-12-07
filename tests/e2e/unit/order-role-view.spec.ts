// Kitchen handles cooking only (lib/dashboard/orderRoleView.ts): the kitchen
// never sees an order before it is accepted, and only gets the cooking steps
// (start preparing, mark ready). Serving, picked up and completing stay with
// owner / manager / service. Pure rules, no database.
import { test, expect } from '@playwright/test'
import {
  advanceActionFor,
  orderDetailForRole,
  orderHistoryForRole,
  orderRowForRole,
  ordersPayloadForRole,
  roleMayAdvanceFrom,
  roleSeesOrder,
} from '../../../lib/dashboard/orderRoleView'
import { can } from '../../../lib/dashboard/permissions'

type Row = { id: string; status: string; next_status: string | null; created_at: string }

const row = (id: string, status: string, next_status: string | null, created_at: string): Row => ({
  id,
  status,
  next_status,
  created_at,
})

test.describe('which permission each step needs', () => {
  test('accepting is order.accept, serving/completing is order.serve, cooking is order.status.advance', () => {
    expect(advanceActionFor('pending')).toBe('order.accept')
    expect(advanceActionFor('confirmed')).toBe('order.status.advance')
    expect(advanceActionFor('preparing')).toBe('order.status.advance')
    expect(advanceActionFor('ready')).toBe('order.serve')
    expect(advanceActionFor('served')).toBe('order.serve')
  })

  test('order.serve is owner, manager and service only', () => {
    expect(can('owner', 'order.serve')).toBe(true)
    expect(can('manager', 'order.serve')).toBe(true)
    expect(can('service', 'order.serve')).toBe(true)
    expect(can('kitchen', 'order.serve')).toBe(false)
  })

  test('kitchen may only start preparing and mark ready', () => {
    expect(roleMayAdvanceFrom('kitchen', 'pending')).toBe(false)
    expect(roleMayAdvanceFrom('kitchen', 'confirmed')).toBe(true)
    expect(roleMayAdvanceFrom('kitchen', 'preparing')).toBe(true)
    expect(roleMayAdvanceFrom('kitchen', 'ready')).toBe(false)
    expect(roleMayAdvanceFrom('kitchen', 'served')).toBe(false)
  })

  test('service, manager and owner may take every step', () => {
    for (const role of ['owner', 'manager', 'service'] as const) {
      for (const from of ['pending', 'confirmed', 'preparing', 'ready', 'served']) {
        expect(roleMayAdvanceFrom(role, from)).toBe(true)
      }
    }
  })
})

test.describe('what the kitchen sees', () => {
  test('kitchen does not see pending orders, others do', () => {
    expect(roleSeesOrder('kitchen', { status: 'pending' })).toBe(false)
    expect(roleSeesOrder('kitchen', { status: 'confirmed' })).toBe(true)
    expect(roleSeesOrder('service', { status: 'pending' })).toBe(true)
  })

  test('next step is hidden when the role may not take it', () => {
    expect(orderRowForRole(row('a', 'ready', 'served', 't'), 'kitchen').next_status).toBeNull()
    expect(orderRowForRole(row('a', 'confirmed', 'preparing', 't'), 'kitchen').next_status).toBe('preparing')
    expect(orderRowForRole(row('a', 'ready', 'served', 't'), 'service').next_status).toBe('served')
  })

  test('orders payload: pending dropped for kitchen, marker follows what is left', () => {
    const payload = {
      active: [
        row('p', 'pending', 'confirmed', '2026-12-08T10:05:00Z'),
        row('c', 'confirmed', 'preparing', '2026-12-08T10:01:00Z'),
        row('r', 'ready', 'served', '2026-12-08T10:00:00Z'),
      ],
      completedToday: [row('d', 'completed', null, '2026-12-08T09:00:00Z')],
      now_iso: '2026-12-08T10:10:00Z',
      server_max_created_at: '2026-12-08T10:05:00Z',
    }

    const kitchen = ordersPayloadForRole(payload, 'kitchen')
    expect(kitchen.active.map((o) => o.id)).toEqual(['c', 'r'])
    expect(kitchen.active.find((o) => o.id === 'r')?.next_status).toBeNull()
    expect(kitchen.server_max_created_at).toBe('2026-12-08T10:01:00Z')
    expect(kitchen.now_iso).toBe(payload.now_iso)

    const service = ordersPayloadForRole(payload, 'service')
    expect(service.active).toEqual(payload.active)
    expect(service.server_max_created_at).toBe('2026-12-08T10:05:00Z')
  })

  test('empty payload keeps a null marker', () => {
    const empty = { active: [], completedToday: [], now_iso: 'x', server_max_created_at: null }
    expect(ordersPayloadForRole(empty, 'kitchen').server_max_created_at).toBeNull()
  })

  test('order detail of a pending order is not found for the kitchen', () => {
    const detail = { order: row('p', 'pending', 'confirmed', 't'), items: [] }
    expect(orderDetailForRole(detail, 'kitchen')).toBeNull()
    expect(orderDetailForRole(detail, 'service')).toEqual(detail)
    expect(orderDetailForRole(null, 'owner')).toBeNull()
  })

  test('history hides steps the kitchen may not take', () => {
    const history = { date: '2026-12-08', orders: [row('s', 'served', 'completed', 't')] }
    expect(orderHistoryForRole(history, 'kitchen').orders[0].next_status).toBeNull()
    expect(orderHistoryForRole(history, 'manager').orders[0].next_status).toBe('completed')
  })
})
