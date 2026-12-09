import { describe, expect, it } from 'vitest'
import { autoStartAt, autoStartRemaining, extendAutoStart } from './autoStart'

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

describe('autoStartAt', () => {
  const startedAt = 1_000_000

  it('reads the countdown from the clock', () => {
    expect(autoStartAt(startedAt, startedAt + 90_000, startedAt)).toEqual({ total: 90, progress: 0 })
    const half = autoStartAt(startedAt, startedAt + 90_000, startedAt + 45_000)
    expect(half.progress).toBeCloseTo(0.5)
    expect(autoStartRemaining(half)).toBe(45)
  })

  it('is over once the end has passed, however long the page slept', () => {
    const late = autoStartAt(startedAt, startedAt + 90_000, startedAt + 600_000)
    expect(late.progress).toBe(1)
    expect(autoStartRemaining(late)).toBe(0)
  })

  it('never runs backwards before the start', () => {
    expect(autoStartAt(startedAt, startedAt + 90_000, startedAt - 5_000).progress).toBe(0)
  })

  it('is over when it has no length', () => {
    expect(autoStartAt(startedAt, startedAt, startedAt)).toEqual({ total: 0, progress: 1 })
  })

  it('"+30″" moves the end 30 seconds later and keeps the seconds gone', () => {
    const next = extendAutoStart(autoStartAt(startedAt, startedAt + 90_000, startedAt + 30_000), 30)
    expect(startedAt + next.total * 1000).toBe(startedAt + 120_000)
    expect(autoStartRemaining(next)).toBe(90)
  })
})
