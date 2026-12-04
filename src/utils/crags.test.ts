import { describe, expect, it } from 'vitest'
import type { AscentType, Climb } from '../types'
import { cragKey, cragList, cragName, cragStats, isAtCrag } from './crags'

let n = 0
const climb = (location: string, grade: string, ascentType: AscentType, date = '2026-11-01'): Climb => ({
  id: `c${n++}`,
  date,
  name: 'Via',
  grade,
  style: 'sport',
  ascentType,
  location,
  rating: 3,
})

describe('cragName / cragKey', () => {
  it('keeps what comes before the first "·", trimmed', () => {
    expect(cragName('Ferentillo · Settore Sinistro')).toBe('Ferentillo')
    expect(cragName('  Sperlonga  ')).toBe('Sperlonga')
    expect(cragName('Grotti·Placca·Dx')).toBe('Grotti')
  })

  it('is empty without a location, even from a loose backup', () => {
    expect(cragName('')).toBe('')
    expect(cragName(' · settore')).toBe('')
    expect(cragName(undefined)).toBe('')
  })

  it('merges spellings that differ only in case', () => {
    expect(cragKey('FERENTILLO · Pippo')).toBe(cragKey('ferentillo'))
  })
})

describe('cragList', () => {
  it('is empty when no climb has a location', () => {
    expect(cragList([climb('', '6a', 'flash'), climb('  ', '6b', 'onsight')])).toEqual([])
  })

  it('lists each crag once, most climbed first, then A→Z', () => {
    const list = cragList([
      climb('Sperlonga', '6a', 'flash'),
      climb('Ferentillo · Sx', '6b', 'redpoint'),
      climb('ferentillo', '6c', 'project'),
      climb('Arco', '6a', 'onsight'),
      climb('', '5c', 'onsight'),
    ])
    expect(list.map((c) => [c.name, c.count])).toEqual([
      ['Ferentillo', 2],
      ['Arco', 1],
      ['Sperlonga', 1],
    ])
  })

  it('names a merged crag with its most used spelling, the latest on a tie', () => {
    const used = cragList([
      climb('ferentillo', '6a', 'flash', '2026-11-10'),
      climb('Ferentillo', '6a', 'flash', '2026-10-01'),
      climb('Ferentillo', '6a', 'flash', '2026-10-02'),
    ])
    expect(used[0].name).toBe('Ferentillo')
    const tie = cragList([
      climb('ferentillo', '6a', 'flash', '2026-10-01'),
      climb('Ferentillo', '6a', 'flash', '2026-11-10'),
    ])
    expect(tie[0].name).toBe('Ferentillo')
  })
})

describe('isAtCrag', () => {
  it('matches by key, and "all" matches everything', () => {
    const c = climb('Ferentillo · Sx', '6a', 'flash')
    expect(isAtCrag(c, 'ferentillo')).toBe(true)
    expect(isAtCrag(c, 'arco')).toBe(false)
    expect(isAtCrag(climb('', '6a', 'flash'), 'all')).toBe(true)
  })
})

describe('cragStats', () => {
  const climbs = [
    climb('Ferentillo', '6b', 'redpoint', '2026-10-12'),
    climb('Ferentillo · Sx', '6a+', 'flash', '2026-11-22'),
    climb('FERENTILLO', '7a', 'project', '2026-11-20'),
    climb('Ferentillo', '6B+', 'onsight', '2026-09-01'),
    climb('Arco', '7b', 'redpoint', '2026-12-01'),
  ]

  it('counts sends and projects, takes the hardest send and the last visit', () => {
    expect(cragStats(climbs, 'ferentillo')).toEqual({
      climbs: 4,
      sends: 3,
      projects: 1,
      // the 7a project doesn't count, the Font "6B+" reads as 6b+
      best: '6b+',
      lastVisit: '2026-11-22',
      mix: [
        { type: 'onsight', count: 1 },
        { type: 'flash', count: 1 },
        { type: 'redpoint', count: 1 },
        { type: 'project', count: 1 },
      ],
    })
  })

  it('has no best grade when the crag has only projects', () => {
    const s = cragStats([climb('Grotti', '7a', 'project')], 'grotti')
    expect(s).toMatchObject({ climbs: 1, sends: 0, projects: 1, best: null })
    expect(s.mix).toEqual([{ type: 'project', count: 1 }])
  })

  it('is empty for a crag with no climbs', () => {
    expect(cragStats(climbs, 'nowhere')).toEqual({ climbs: 0, sends: 0, projects: 0, best: null, lastVisit: null, mix: [] })
  })
})
