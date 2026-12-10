import { beforeAll, describe, expect, it } from 'vitest'
import { getProgram } from './getProgram'
import { trackPlaces } from './liftGroups'
import { loadProgram } from './programLoader'

describe('trackPlaces', () => {
  beforeAll(async () => {
    await loadProgram('chiurazzi_ottobre')
  })

  it('puts every lift of the card under its session, in the session\'s order', () => {
    const places = trackPlaces(getProgram('chiurazzi_ottobre'))
    expect(places.get('gc-trazioni')).toMatchObject({ group: { key: 'a', label: 'A', index: 0 }, order: 0 })
    expect(places.get('gc-panca')).toMatchObject({ group: { key: 'b', label: 'B', title: 'Petto, dorsali e femorali' }, order: 0 })
    expect(places.get('gc-squat-bulgaro')?.group.label).toBe('C')
  })

  it('puts an "oppure" right after the lift it replaces', () => {
    const places = trackPlaces(getProgram('chiurazzi_ottobre'))
    const stacchi = places.get('gc-stacchi-rumeni')!
    const alternative = [...places.entries()].find(([, p]) => p.group.key === 'b' && p.order === stacchi.order + 0.5)
    expect(alternative).toBeDefined()
  })
})
