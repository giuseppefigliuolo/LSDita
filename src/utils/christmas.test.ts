import { describe, expect, it } from 'vitest'
import { CHRISTMAS_GREETING, isChristmasTime } from './christmas'
import { toSpoken } from './spokenText'

describe('isChristmasTime', () => {
  it('is on from Christmas Eve to Santo Stefano, all day long', () => {
    expect(isChristmasTime(new Date(2026, 11, 24, 0, 0))).toBe(true)
    expect(isChristmasTime(new Date(2026, 11, 25, 12))).toBe(true)
    expect(isChristmasTime(new Date(2026, 11, 26, 23, 59))).toBe(true)
  })

  it('is off the day before and the day after', () => {
    expect(isChristmasTime(new Date(2026, 11, 23, 23, 59))).toBe(false)
    expect(isChristmasTime(new Date(2026, 11, 27, 0, 0))).toBe(false)
  })

  it('is off on the same days of other months', () => {
    expect(isChristmasTime(new Date(2026, 10, 25, 12))).toBe(false)
    expect(isChristmasTime(new Date(2027, 0, 25, 12))).toBe(false)
  })

  it('comes back every year', () => {
    expect(isChristmasTime(new Date(2027, 11, 25, 9))).toBe(true)
  })
})

describe('CHRISTMAS_GREETING', () => {
  it('is spelled for the Italian voice: toSpoken has nothing to fix', () => {
    expect(toSpoken(CHRISTMAS_GREETING)).toBe(CHRISTMAS_GREETING)
    expect(CHRISTMAS_GREETING).toContain('alé')
    expect(CHRISTMAS_GREETING).not.toMatch(/allez/i)
  })
})
