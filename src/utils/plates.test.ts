import { describe, expect, it } from 'vitest'
import { DEFAULT_PLATES, formatPlates, platesPerSide } from './plates'

describe('platesPerSide', () => {
  it('loads each side with the heaviest plates first', () => {
    expect(platesPerSide(100, 20, DEFAULT_PLATES)).toEqual({ perSide: [25, 15], loadedKg: 100, missingKg: 0 })
    expect(platesPerSide(82.5, 20, DEFAULT_PLATES)).toEqual({ perSide: [25, 5, 1.25], loadedKg: 82.5, missingKg: 0 })
    expect(platesPerSide(140, 20, DEFAULT_PLATES).perSide).toEqual([25, 25, 10])
  })

  it('uses the fewest plates, also where the heaviest first would not', () => {
    // 20 a side with 15 and 10 only: two 10s, not 15 and nothing
    expect(platesPerSide(60, 20, [15, 10])).toEqual({ perSide: [10, 10], loadedKg: 60, missingKg: 0 })
  })

  it('gets as close as it can without going over, and says what is missing', () => {
    expect(platesPerSide(83, 20, DEFAULT_PLATES)).toEqual({ perSide: [25, 5, 1.25], loadedKg: 82.5, missingKg: 0.5 })
    expect(platesPerSide(30, 20, [10])).toEqual({ perSide: [], loadedKg: 20, missingKg: 10 })
  })

  it('puts nothing on at or below the bar\'s weight', () => {
    expect(platesPerSide(20, 20, DEFAULT_PLATES)).toEqual({ perSide: [], loadedKg: 20, missingKg: 0 })
    expect(platesPerSide(15, 20, DEFAULT_PLATES)).toEqual({ perSide: [], loadedKg: 20, missingKg: 0 })
  })

  it('works with another bar and with odd sizes', () => {
    expect(platesPerSide(30, 15, [5, 2.5, 1.25]).perSide).toEqual([5, 2.5])
    expect(platesPerSide(23, 20, [1, 0.5]).perSide).toEqual([1, 0.5])
  })
})

describe('formatPlates', () => {
  it('counts equal plates and writes decimals the Italian way', () => {
    expect(formatPlates([25, 25, 10, 2.5])).toBe('2 × 25 · 10 · 2,5')
    expect(formatPlates([])).toBe('nessun disco')
  })
})
