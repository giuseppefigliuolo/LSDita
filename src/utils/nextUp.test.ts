import { describe, expect, it } from 'vitest'
import { nextUpLift, shownKg, weightQualifier } from './nextUp'

describe('weightQualifier', () => {
  it('says ballast on pull-ups with kilos, bodyweight without', () => {
    expect(weightQualifier({ equipment: 'pull_up_bar' }, 15)).toBe('zavorra')
    expect(weightQualifier({ equipment: 'pull_up_bar' }, 0)).toBe('corpo libero')
  })

  it('says per dumbbell on dumbbells, one dumbbell when the card says so', () => {
    expect(weightQualifier({ equipment: 'dumbbells', weight: '24 kg per manubrio' }, 24)).toBe('per manubrio')
    expect(weightQualifier({ equipment: 'dumbbells', weight: '20-22 kg un manubrio' }, 22)).toBe('un manubrio')
    expect(weightQualifier({ equipment: 'dumbbells' }, 8)).toBe('per manubrio')
  })

  it('says backpack when the card loads one, nothing on a barbell', () => {
    expect(weightQualifier({ equipment: 'bodyweight', weight: 'zaino 5 kg' }, 5)).toBe('zaino')
    expect(weightQualifier({ equipment: 'barbell', weight: '80 kg' }, 80)).toBeUndefined()
  })
})

describe('shownKg', () => {
  it('writes kilos, ballast with a plus, nothing for none', () => {
    expect(shownKg({ equipment: 'dumbbells' }, 7.5)).toBe('7,5')
    expect(shownKg({ equipment: 'pull_up_bar' }, 15)).toBe('+15')
    expect(shownKg({ equipment: 'pull_up_bar' }, 0)).toBeNull()
    expect(shownKg({ equipment: 'bodyweight' }, 0)).toBeNull()
  })
})

describe('nextUpLift', () => {
  it('builds the "Dopo" card of a set', () => {
    expect(nextUpLift({ name: 'Spinte con manubri', equipment: 'dumbbells' }, 'Serie 3 di 3', 24, 10)).toEqual({
      name: 'Spinte con manubri',
      step: 'Serie 3 di 3',
      kg: '24',
      reps: '10',
      qualifier: 'per manubrio',
    })
  })

  it('leaves the numbers out when there are none', () => {
    expect(nextUpLift({ name: 'Plank' }, 'Serie 2 di 3', null, null)).toEqual({
      name: 'Plank',
      step: 'Serie 2 di 3',
      kg: null,
      reps: undefined,
      qualifier: undefined,
    })
  })
})
