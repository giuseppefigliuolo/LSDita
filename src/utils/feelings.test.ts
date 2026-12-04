import { describe, expect, it } from 'vitest'
import { getWorkoutFeeling, isFeeling } from './feelings'

describe('getWorkoutFeeling', () => {
  it('reads the feeling saved with the session', () => {
    expect(getWorkoutFeeling({ feeling: 4 })).toBe(4)
  })

  it('prefers the session over its note', () => {
    expect(getWorkoutFeeling({ feeling: 2 }, { feeling: 5 })).toBe(2)
  })

  it('falls back to the note for sessions saved before v1.11', () => {
    expect(getWorkoutFeeling({}, { feeling: 3 })).toBe(3)
  })

  it('is undefined when neither has one', () => {
    expect(getWorkoutFeeling({})).toBeUndefined()
    expect(getWorkoutFeeling({}, {})).toBeUndefined()
  })

  it('ignores values that are not a feeling', () => {
    expect(getWorkoutFeeling({ feeling: 0 }, { feeling: 7 })).toBeUndefined()
    expect(getWorkoutFeeling({ feeling: 9 }, { feeling: 5 })).toBe(5)
  })
})

describe('isFeeling', () => {
  it.each([1, 2, 3, 4, 5])('%d is a feeling', (n) => expect(isFeeling(n)).toBe(true))
  it.each([0, 6, 2.5, '3', null, undefined])('%j is not', (x) => expect(isFeeling(x)).toBe(false))
})
