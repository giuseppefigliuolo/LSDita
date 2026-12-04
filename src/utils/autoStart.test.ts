import { describe, expect, it } from 'vitest'
import { autoStartRemaining, extendAutoStart } from './autoStart'

describe('autoStartRemaining', () => {
  it('rounds up like the label', () => {
    expect(autoStartRemaining({ total: 90, progress: 0 })).toBe(90)
    expect(autoStartRemaining({ total: 90, progress: 0.5 })).toBe(45)
    expect(autoStartRemaining({ total: 90, progress: 0.999 })).toBe(1)
    expect(autoStartRemaining({ total: 90, progress: 1 })).toBe(0)
  })
})

describe('extendAutoStart', () => {
  it('adds 30 seconds to what is left and keeps what has gone', () => {
    const next = extendAutoStart({ total: 90, progress: 1 / 3 }, 30)
    expect(next.total).toBe(120)
    expect(next.progress).toBeCloseTo(30 / 120)
    expect(autoStartRemaining(next)).toBe(90)
  })

  it('stacks taps', () => {
    let c = { total: 60, progress: 0 }
    c = extendAutoStart(c, 30)
    c = extendAutoStart(c, 30)
    expect(c).toEqual({ total: 120, progress: 0 })
    expect(autoStartRemaining(c)).toBe(120)
  })

  it('still works in the last second', () => {
    const next = extendAutoStart({ total: 10, progress: 0.95 }, 30)
    expect(autoStartRemaining(next)).toBe(31)
    expect(next.progress).toBeCloseTo(9.5 / 40)
  })
})
