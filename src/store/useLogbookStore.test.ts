import { beforeEach, describe, expect, it } from 'vitest'
import type { Climb } from '../types'
import { useLogbookStore } from './useLogbookStore'

const climb = (overrides: Partial<Climb> = {}): Climb => ({
  id: 'c1',
  date: '2026-11-22',
  name: 'Spigolo',
  grade: '6b',
  style: 'sport',
  ascentType: 'redpoint',
  attempts: 3,
  location: 'Ferentillo',
  rating: 4,
  ...overrides,
})

describe('useLogbookStore', () => {
  beforeEach(() => {
    useLogbookStore.setState({ climbs: [] })
  })

  it('adds, updates and deletes climbs by id', () => {
    const store = useLogbookStore.getState()
    store.addClimb(climb({ id: 'c1', name: 'Spigolo' }))
    store.addClimb(climb({ id: 'c2', name: 'Pancia', style: 'boulder', grade: '6c' }))

    store.updateClimb('c1', { grade: '6b+', attempts: 4 })
    expect(useLogbookStore.getState().climbs).toEqual([
      climb({ id: 'c1', name: 'Spigolo', grade: '6b+', attempts: 4 }),
      climb({ id: 'c2', name: 'Pancia', style: 'boulder', grade: '6c' }),
    ])

    store.deleteClimb('c1')
    expect(useLogbookStore.getState().climbs.map((c) => c.id)).toEqual(['c2'])
  })
})
