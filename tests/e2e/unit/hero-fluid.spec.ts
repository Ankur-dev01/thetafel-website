import { test, expect } from '@playwright/test'
import { createFluid } from '../../../components/home/fluid'

const STILL = [128, 128, 0, 255]

test.describe('hero background liquid', () => {
  test('is carried along with the cursor and comes to rest in its place', () => {
    const fluid = createFluid(84, 52)
    expect(fluid.moving()).toBe(false)

    fluid.stir(30, 26, 40, 26, 60, 0, 5, 0.3)
    for (let i = 0; i < 20; i++) fluid.step(1 / 60)
    const [carried, , warmth] = fluid.picture().slice((26 * 84 + 40) * 4)
    // Less than the middle value: the picture here comes from the left, where the cursor came from.
    expect(carried).toBeLessThan(STILL[0])
    expect(warmth).toBeGreaterThan(0)

    let seconds = 0
    while (fluid.moving() && seconds < 30) {
      fluid.step(1 / 60)
      seconds += 1 / 60
    }
    expect(seconds).toBeLessThan(15)
    expect([...fluid.picture().slice((26 * 84 + 40) * 4, (26 * 84 + 41) * 4)]).toEqual(STILL)
  })

  test('survives a wild cursor at the edge', () => {
    const fluid = createFluid(39, 84)
    for (let i = 0; i < 100; i++) {
      fluid.stir(-5, -5, 45, 90, 1e5, -1e5, 5, 0.3)
      fluid.drop(0, 84, 7, 1e4)
      fluid.step(0.05)
    }
    expect([...fluid.picture()].every(Number.isFinite)).toBe(true)
  })
})
