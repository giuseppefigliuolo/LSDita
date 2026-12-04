import { describe, expect, it } from 'vitest'
import { nudgeTarget, reachedTarget, rulerOffset, rulerValueAt, RULER_TICK_W } from './ruler'

describe('ruler geometry', () => {
  it('puts each second one tick apart, min at the start', () => {
    expect(rulerOffset(3, 3)).toBe(0)
    expect(rulerOffset(10, 3)).toBe(7 * RULER_TICK_W)
    expect(rulerValueAt(7 * RULER_TICK_W, 3, 120)).toBe(10)
  })

  it('reads the nearest tick and stays within min and max', () => {
    expect(rulerValueAt(64, 1, 60)).toBe(7)
    expect(rulerValueAt(66, 1, 60)).toBe(8)
    expect(rulerValueAt(-30, 1, 60)).toBe(1)
    expect(rulerValueAt(9999, 1, 60)).toBe(60)
  })
})

describe('rapid −/+ taps', () => {
  /**
   * The ruler as the component drives it: each tap aims from the target
   * still being scrolled to, and the value only follows the scroll once
   * the target is reached.
   */
  function tap(state: { value: number; target: number | null }, delta: number, min = 1, max = 60) {
    const target = nudgeTarget(state.target, state.value, delta, min, max)
    return { value: target, target }
  }

  it('land on the exact value, whatever the ruler shows mid-scroll', () => {
    let state: { value: number; target: number | null } = { value: 7, target: null }
    for (let i = 0; i < 5; i++) state = tap(state, +1)
    expect(state.value).toBe(12)
    // Mid-way the ruler is still near 8: not there yet, the lock holds
    expect(reachedTarget(rulerOffset(8, 1) + 3, 12, 1)).toBe(false)
    expect(reachedTarget(rulerOffset(12, 1), 12, 1)).toBe(true)
    for (let i = 0; i < 3; i++) state = tap(state, -1)
    expect(state.value).toBe(9)
  })

  it('start from the shown value when nothing is scrolling, and stop at the ends', () => {
    expect(nudgeTarget(null, 7, 1, 1, 60)).toBe(8)
    expect(nudgeTarget(60, 59, 1, 1, 60)).toBe(60)
    expect(nudgeTarget(null, 1, -1, 1, 60)).toBe(1)
  })
})
