import { describe, expect, it } from 'vitest'
import { extendTimer, timerElapsed } from './useTimer'

describe('timerElapsed', () => {
  it('counts the seconds run since the start', () => {
    expect(timerElapsed(1000, 4500, 10)).toBe(3.5)
  })

  it('never goes past the timer length, however late it is read', () => {
    // A 7″ hang read a frame after it ran out
    expect(timerElapsed(0, 7016, 7)).toBe(7)
  })

  it('never goes negative', () => {
    expect(timerElapsed(2000, 1500, 10)).toBe(0)
  })
})

describe('extendTimer', () => {
  it('adds the seconds to both the length and what is left', () => {
    // 90s rest, 60s gone: 30 left, then +30
    expect(extendTimer(90, 60, 30)).toEqual({ duration: 120, remaining: 60 })
  })

  it('stacks taps', () => {
    const once = extendTimer(90, 80, 30)
    const twice = extendTimer(once.duration, 80, 30)
    expect(twice).toEqual({ duration: 150, remaining: 70 })
  })

  it('keeps the sand in step: the ratio left grows with the time added', () => {
    const { duration, remaining } = extendTimer(60, 50, 30)
    expect(remaining / duration).toBeCloseTo(40 / 90)
    expect(remaining / duration).toBeGreaterThan(10 / 60)
  })

  it('never reports a negative time left', () => {
    expect(extendTimer(10, 50, 30)).toEqual({ duration: 40, remaining: 0 })
  })
})
