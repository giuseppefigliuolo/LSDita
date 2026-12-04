import { describe, expect, it } from 'vitest'
import { getGoCue, getSetStartCue } from './sides'

describe('getGoCue', () => {
  const hang = { sets: 5, repsPerSet: 1 }
  const repeaters = { sets: 3, repsPerSet: 6 }

  it('says "Vai!" for an ordinary start', () => {
    expect(getGoCue(hang, 1, 1)).toBe('Vai!')
    expect(getGoCue(repeaters, 2, 3)).toBe('Vai!')
    expect(getGoCue({ sets: 1, repsPerSet: 1 }, 1, 1)).toBe('Vai!')
    expect(getGoCue({}, 1, 1)).toBe('Vai!')
  })

  it('calls the last set', () => {
    expect(getGoCue(hang, 5, 1)).toBe('Ultima serie, vai!')
    expect(getGoCue(repeaters, 3, 1)).toBe('Ultima serie, vai!')
    expect(getGoCue(repeaters, 3, 4)).toBe('Vai!')
  })

  it('calls the last rep of a multi-rep set', () => {
    expect(getGoCue(repeaters, 1, 6)).toBe('Ultima ripetizione, vai!')
    expect(getGoCue({ sets: 1, repsPerSet: 4 }, 1, 4)).toBe('Ultima ripetizione, vai!')
  })

  it('says "Ultima, vai!" on the last rep of the last set', () => {
    expect(getGoCue(repeaters, 3, 6)).toBe('Ultima, vai!')
  })

  it('names the side first on one-sided exercises', () => {
    expect(getGoCue({ side: 'left', ...hang }, 1, 1)).toBe('Sinistra, vai!')
    expect(getGoCue({ side: 'alternate_sets', sets: 4, repsPerSet: 1 }, 4, 1)).toBe('Destra, ultima serie, vai!')
    expect(getGoCue({ side: 'alternate_reps', sets: 2, repsPerSet: 4 }, 1, 4)).toBe('Destra, ultima ripetizione, vai!')
  })

  it('a reps exercise only ever counts sets (its reps are not timed one by one)', () => {
    expect(getGoCue({ sets: 3, repsPerSet: 8 }, 3, 1)).toBe('Ultima serie, vai!')
  })
})

describe('getSetStartCue', () => {
  it('numbers the set, or calls the last one', () => {
    expect(getSetStartCue({ sets: 3, repsPerSet: 1 }, 2)).toBe('Serie 2. Vai!')
    expect(getSetStartCue({ sets: 3, repsPerSet: 1 }, 3)).toBe('Ultima serie, vai!')
    expect(getSetStartCue({ side: 'alternate_sets', sets: 4, repsPerSet: 1 }, 2)).toBe('Serie 2. Destra, vai!')
  })
})
