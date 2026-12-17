import { describe, expect, it } from 'vitest'
import { COLOR } from '../styles/tokens'
import { getExerciseColor } from './exerciseColors'

describe('getExerciseColor', () => {
  it('cycles through the 5 exercise pastels by index', () => {
    expect(getExerciseColor(0)).toEqual({ name: 'peach', bg: COLOR.pastelPeach, ray: COLOR.rayPeach })
    expect(getExerciseColor(4)).toEqual({ name: 'lavender', bg: COLOR.pastelLavender, ray: COLOR.rayLavender })
    expect(getExerciseColor(5)).toEqual(getExerciseColor(0))
    expect(getExerciseColor(7)).toEqual(getExerciseColor(2))
  })
})
