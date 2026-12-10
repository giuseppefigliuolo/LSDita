import { describe, expect, it } from 'vitest'
import { bodySeries, parseMeasure } from './body'

const entries = [
  { id: '3', date: '2026-12-09', weightKg: 77.2, vita: 83 },
  { id: '1', date: '2026-11-25', weightKg: 78.4, vita: 84.5 },
  { id: '2', date: '2026-12-02', vita: 84 },
]

describe('bodySeries', () => {
  it('lines up one measure oldest first, with the latest and its change', () => {
    expect(bodySeries(entries, 'weightKg')).toEqual({
      points: [
        { date: '2026-11-25', value: 78.4 },
        { date: '2026-12-09', value: 77.2 },
      ],
      latest: 77.2,
      change: -1.2,
    })
    expect(bodySeries(entries, 'vita').change).toBe(-1)
  })

  it('has no change with a single point, and nothing for a measure never taken', () => {
    expect(bodySeries([entries[0]], 'weightKg')).toMatchObject({ latest: 77.2, change: null })
    expect(bodySeries(entries, 'coscia')).toEqual({ points: [], latest: null, change: null })
  })
})

describe('parseMeasure', () => {
  it('reads Italian and English decimals, to one decimal', () => {
    expect(parseMeasure('82,5')).toBe(82.5)
    expect(parseMeasure(' 36.25 ')).toBe(36.3)
  })

  it('leaves out empty, zero, negative and absurd values', () => {
    expect(parseMeasure('')).toBeUndefined()
    expect(parseMeasure('0')).toBeUndefined()
    expect(parseMeasure('-3')).toBeUndefined()
    expect(parseMeasure('abc')).toBeUndefined()
    expect(parseMeasure('900')).toBeUndefined()
    // Rounded first: 0,04 is no measure, 499,96 is 500
    expect(parseMeasure('0,04')).toBeUndefined()
    expect(parseMeasure('499,96')).toBeUndefined()
  })

  it('reads the number with its unit after it', () => {
    expect(parseMeasure('78,5 kg')).toBe(78.5)
    expect(parseMeasure('35cm')).toBe(35)
    expect(parseMeasure('kg 78')).toBeUndefined()
  })
})
