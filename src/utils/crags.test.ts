import { describe, expect, it } from 'vitest'
import type { AscentType, Climb } from '../types'
import { cragKey, cragList, cragName, cragStats, isAtCrag, titleCaseIT } from './crags'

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

  it('leaves the sector out, whatever separates it', () => {
    expect(cragName('cerchiara - settore 1')).toBe('cerchiara')
    expect(cragName('Cerchiara settore 2')).toBe('Cerchiara')
    expect(cragName('CERCHIARA – Sett. 3')).toBe('CERCHIARA')
    expect(cragName('Ferentillo · Precipizio')).toBe('Ferentillo')
    expect(cragName('Sperlonga')).toBe('Sperlonga')
    expect(cragName('Cerchiara — Placca')).toBe('Cerchiara')
    expect(cragName('Grotti, Placca Dx')).toBe('Grotti')
    expect(cragName('Arco/Massone')).toBe('Arco')
    expect(cragName('Cerchiara-settore 4')).toBe('Cerchiara')
    expect(cragName('Cerchiara -Sett.5')).toBe('Cerchiara')
    expect(cragName('Cerchiara sector B')).toBe('Cerchiara')
    expect(cragName('Cerchiara parete Nord')).toBe('Cerchiara')
    expect(cragName('Cerchiara ZONA 3')).toBe('Cerchiara')
    expect(cragName('  Monte   Moro  ')).toBe('Monte Moro')
  })

  it('keeps names that only look like a sector', () => {
    // The sector word first is the crag itself
    expect(cragName('Parete Rossa')).toBe('Parete Rossa')
    expect(cragName('Zona Franca · Sx')).toBe('Zona Franca')
    // A dash without spaces is part of the name; a word that only starts like one isn't a sector
    expect(cragName("Sant'Elia-Fiumerapido")).toBe("Sant'Elia-Fiumerapido")
    expect(cragName('Monte Settebagni')).toBe('Monte Settebagni')
    expect(cragName('Pizzo Zonale')).toBe('Pizzo Zonale')
    // No name or number after the word: nothing to drop
    expect(cragName('Cerchiara settore')).toBe('Cerchiara settore')
  })

  it('gives every spelling of a crag and its sectors the same key', () => {
    const keys = ['cerchiara - settore 1', 'Cerchiara settore 2', 'CERCHIARA – Sett. 3', 'Cerchiara'].map(cragKey)
    expect(new Set(keys)).toEqual(new Set(['cerchiara']))
  })

  it('is empty, not a crash, for a climb with no location at all', () => {
    expect(cragKey(undefined)).toBe('')
    expect(cragName(null as unknown as string)).toBe('')
  })
})

describe('titleCaseIT', () => {
  it('capitalises each word, keeps articles and prepositions small', () => {
    expect(titleCaseIT('cerchiara')).toBe('Cerchiara')
    expect(titleCaseIT('MONTE DI CERCHIARA')).toBe('Monte di Cerchiara')
    expect(titleCaseIT("sant'elia")).toBe("Sant'Elia")
    expect(titleCaseIT("rocca dell'orso")).toBe("Rocca dell'Orso")
    expect(titleCaseIT("l'aquila")).toBe("L'Aquila")
    expect(titleCaseIT('la sportiva')).toBe('La Sportiva')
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

  it('merges a crag\'s sectors into one, under its capitalised name', () => {
    const list = cragList([
      climb('cerchiara - settore 1', '6a', 'flash', '2026-11-01'),
      climb('Cerchiara settore 2', '6b', 'redpoint', '2026-10-01'),
      climb('CERCHIARA – Sett. 3', '6c', 'project', '2026-11-20'),
      climb('Ferentillo · Precipizio', '6b+', 'redpoint'),
      climb('Sperlonga', '7a', 'onsight'),
      { ...climb('', '5c', 'onsight'), location: undefined as unknown as string },
    ])
    expect(list.map((c) => [c.name, c.count])).toEqual([
      ['Cerchiara', 3],
      ['Ferentillo', 1],
      ['Sperlonga', 1],
    ])
  })

  it('prefers a capitalised spelling, even a less used one, and title-cases when there is none', () => {
    const mixed = cragList([
      climb('ARCO', '6a', 'flash', '2026-11-10'),
      climb('ARCO', '6a', 'flash', '2026-11-11'),
      climb('Arco · Massone', '6a', 'flash', '2026-10-01'),
    ])
    expect(mixed[0].name).toBe('Arco')
    const shouted = cragList([
      climb('MONTE DI CERCHIARA', '6a', 'flash', '2026-11-10'),
      climb('monte di cerchiara settore 2', '6a', 'flash', '2026-10-01'),
    ])
    expect(shouted).toEqual([{ key: 'monte di cerchiara', name: 'Monte di Cerchiara', count: 2 }])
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
  it('matches by key, and null (no crag picked) matches everything', () => {
    const c = climb('Ferentillo · Sx', '6a', 'flash')
    expect(isAtCrag(c, 'ferentillo')).toBe(true)
    expect(isAtCrag(c, 'arco')).toBe(false)
    expect(isAtCrag(c, null)).toBe(true)
    expect(isAtCrag(climb('', '6a', 'flash'), null)).toBe(true)
  })

  it('treats a crag named "All" like any other crag', () => {
    const climbs = [climb('All', '6a', 'flash'), climb('All · Sx', '6b', 'project'), climb('Arco', '7a', 'redpoint')]
    expect(cragList(climbs).map((c) => [c.key, c.name, c.count])).toEqual([
      ['all', 'All', 2],
      ['arco', 'Arco', 1],
    ])
    expect(climbs.filter((c) => isAtCrag(c, 'all')).map((c) => c.location)).toEqual(['All', 'All · Sx'])
    expect(cragStats(climbs, 'all')).toMatchObject({ climbs: 2, sends: 1, projects: 1, best: '6a' })
  })

  it('never matches a climb with no location to a crag', () => {
    const loose = { ...climb('', '6a', 'flash'), location: undefined as unknown as string }
    expect(isAtCrag(loose, 'ferentillo')).toBe(false)
    expect(isAtCrag(loose, null)).toBe(true)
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
