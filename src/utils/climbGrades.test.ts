import { describe, expect, it } from 'vitest'
import type { AscentType, Climb, ClimbStyle } from '../types'
import {
  FONT_GRADES,
  displayGrade,
  gradeForStyle,
  gradeIndex,
  gradeTone,
  latestSendScale,
  maxGrade,
  newMaxAfterSave,
  toFontGrade,
} from './climbGrades'

let n = 0
function climb(grade: string, style: ClimbStyle, ascentType: AscentType = 'redpoint'): Climb {
  n += 1
  return {
    id: `c${n}`,
    date: '2026-11-22',
    name: `Via ${n}`,
    grade,
    style,
    ascentType,
    location: 'Ferentillo',
    rating: 4,
  }
}

describe('maxGrade', () => {
  it('ignores projects', () => {
    const climbs = [
      climb('6b', 'sport', 'redpoint'),
      climb('7a', 'sport', 'project'),
      climb('7A', 'boulder', 'project'),
    ]
    expect(maxGrade(climbs, 'route')).toBe('6b')
    expect(maxGrade(climbs, 'boulder')).toBeNull()
  })

  it('counts onsight, flash and redpoint', () => {
    expect(maxGrade([climb('6a', 'sport', 'onsight')], 'route')).toBe('6a')
    expect(maxGrade([climb('6a+', 'trad', 'flash')], 'route')).toBe('6a+')
    expect(maxGrade([climb('6A', 'boulder', 'redpoint')], 'boulder')).toBe('6A')
  })

  it('keeps routes and boulders apart', () => {
    const climbs = [
      climb('6b', 'sport'),
      climb('6c', 'multipitch'),
      climb('6a+', 'gym'),
      climb('7A', 'boulder'),
      climb('6B+', 'boulder'),
    ]
    expect(maxGrade(climbs, 'route')).toBe('6c')
    expect(maxGrade(climbs, 'boulder')).toBe('7A')
  })

  it('is null with no climbs', () => {
    expect(maxGrade([], 'route')).toBeNull()
  })

  it('reads legacy lowercase boulder grades as Font', () => {
    const climbs = [climb('6b', 'boulder'), climb('6A+', 'boulder'), climb('7a', 'sport')]
    expect(maxGrade(climbs, 'boulder')).toBe('6B')
    expect(maxGrade(climbs, 'route')).toBe('7a')
  })
})

describe('Font grades', () => {
  it('orders from 4 to 9A', () => {
    const order = ['4', '5', '5+', '6A', '6A+', '6B', '6B+', '6C', '6C+', '7A', '7A+', '8C+', '9A']
    const idx = order.map((g) => gradeIndex(g, 'boulder'))
    expect(idx.every((i) => i >= 0)).toBe(true)
    expect([...idx].sort((a, b) => a - b)).toEqual(idx)
    expect(FONT_GRADES[FONT_GRADES.length - 1]).toBe('9A')
  })

  it('maps legacy French boulder grades', () => {
    expect(toFontGrade('6b')).toBe('6B')
    expect(toFontGrade('7c+')).toBe('7C+')
    expect(toFontGrade('5c+')).toBe('5+')
    expect(toFontGrade('5a')).toBe('5')
    expect(toFontGrade('4+')).toBe('4')
    expect(gradeIndex('6b', 'boulder')).toBe(gradeIndex('6B', 'boulder'))
  })

  it('does not touch route grades', () => {
    expect(displayGrade('6b', 'sport')).toBe('6b')
    expect(displayGrade('6b', 'boulder')).toBe('6B')
    expect(gradeIndex('6B', 'sport')).toBe(-1)
  })

  it('does not crash on a missing grade', () => {
    const broken = { ...climb('6a', 'boulder'), grade: undefined as unknown as string }
    expect(() => maxGrade([broken], 'boulder')).not.toThrow()
    expect(gradeTone(broken.grade, 'boulder')).toEqual(gradeTone('???', 'boulder'))
  })
})

describe('gradeTone', () => {
  it('colours both scales by the same bands', () => {
    expect(gradeTone('6b', 'sport')).toEqual(gradeTone('6B', 'boulder'))
    expect(gradeTone('5c', 'sport')).toEqual(gradeTone('5+', 'boulder'))
    expect(gradeTone('8a', 'sport')).toEqual(gradeTone('8A', 'boulder'))
    expect(gradeTone('6b', 'boulder')).toEqual(gradeTone('6B', 'boulder'))
  })

  it('falls back for unknown grades', () => {
    expect(gradeTone('V5', 'boulder')).toEqual(gradeTone('9z', 'sport'))
  })
})

describe('gradeForStyle', () => {
  it('converts between scales when the style changes', () => {
    expect(gradeForStyle('6b', 'boulder')).toBe('6B')
    expect(gradeForStyle('6B+', 'sport')).toBe('6b+')
    expect(gradeForStyle('5+', 'sport')).toBe('6a')
    expect(gradeForStyle('9c', 'boulder')).toBe('6A')
  })
})

describe('newMaxAfterSave', () => {
  const base = () => [climb('6b', 'sport'), climb('6c', 'sport', 'onsight'), climb('6B', 'boulder')]

  it('celebrates a new send harder than the max', () => {
    expect(newMaxAfterSave(base(), climb('6c+', 'sport', 'flash'))).toEqual({
      scale: 'route',
      grade: '6c+',
      previous: '6c',
    })
  })

  it('celebrates a project turned into a send', () => {
    const project = climb('7a', 'sport', 'project')
    const before = [...base(), project]
    expect(newMaxAfterSave(before, { ...project, ascentType: 'redpoint', attempts: 6 })).toEqual({
      scale: 'route',
      grade: '7a',
      previous: '6c',
    })
  })

  it('does not celebrate projects or easier sends', () => {
    expect(newMaxAfterSave(base(), climb('7a', 'sport', 'project'))).toBeNull()
    expect(newMaxAfterSave(base(), climb('6a', 'sport', 'flash'))).toBeNull()
  })

  it('does not celebrate matching the max', () => {
    expect(newMaxAfterSave(base(), climb('6c', 'multipitch', 'redpoint'))).toBeNull()
    expect(newMaxAfterSave(base(), climb('6b', 'boulder', 'flash'))).toBeNull()
  })

  it('does not celebrate the first send on a scale', () => {
    expect(newMaxAfterSave([], climb('7a', 'sport', 'onsight'))).toBeNull()
    const onlyProject = climb('6A', 'boulder', 'project')
    expect(newMaxAfterSave([onlyProject], climb('7A', 'boulder', 'flash'))).toBeNull()
    expect(newMaxAfterSave([onlyProject], { ...onlyProject, ascentType: 'redpoint' })).toBeNull()
  })

  it('keeps routes and boulders apart', () => {
    // 6C beats the boulder max (6B) even though "6c" equals the route max
    expect(newMaxAfterSave(base(), climb('6C', 'boulder', 'flash'))).toEqual({
      scale: 'boulder',
      grade: '6C',
      previous: '6B',
    })
    // A hard boulder does not count against routes, and the other way round
    expect(newMaxAfterSave(base(), climb('6B+', 'boulder', 'flash'))?.scale).toBe('boulder')
    expect(newMaxAfterSave([climb('7A', 'boulder')], climb('7b', 'sport', 'flash'))).toBeNull()
  })

  it('reads legacy lowercase boulder grades as Font', () => {
    const legacy = [climb('6b', 'boulder'), climb('7a', 'sport')]
    expect(newMaxAfterSave(legacy, climb('6B', 'boulder', 'flash'))).toBeNull()
    expect(newMaxAfterSave(legacy, climb('6B+', 'boulder', 'flash'))).toEqual({
      scale: 'boulder',
      grade: '6B+',
      previous: '6B',
    })
    const legacyProject = climb('6c', 'boulder', 'project')
    expect(
      newMaxAfterSave([...legacy, legacyProject], { ...legacyProject, ascentType: 'redpoint' }),
    ).toEqual({ scale: 'boulder', grade: '6C', previous: '6B' })
  })

  it('does not celebrate editing a climb that was already a send', () => {
    const sent = climb('6c', 'sport', 'redpoint')
    const before = [climb('6b', 'sport'), sent]
    expect(newMaxAfterSave(before, { ...sent, grade: '7a' })).toBeNull()
    expect(newMaxAfterSave(before, { ...sent, ascentType: 'flash' })).toBeNull()
  })
})

describe('latestSendScale', () => {
  it('follows the most recent send, ignoring projects', () => {
    const route = { ...climb('6b', 'sport'), date: '2026-11-20' }
    const boulder = { ...climb('6B', 'boulder'), date: '2026-11-25' }
    const project = { ...climb('7a', 'sport', 'project'), date: '2026-11-30' }
    expect(latestSendScale([route, boulder, project])).toBe('boulder')
    expect(latestSendScale([boulder, { ...route, date: '2026-11-26' }])).toBe('route')
  })

  it('breaks ties on the same day by the last logged', () => {
    const a = { ...climb('6b', 'sport'), date: '2026-11-20' }
    const b = { ...climb('6B', 'boulder'), date: '2026-11-20' }
    expect(latestSendScale([a, b])).toBe('boulder')
    expect(latestSendScale([b, a])).toBe('route')
  })

  it('is null with no sends', () => {
    expect(latestSendScale([climb('7a', 'sport', 'project')])).toBeNull()
  })
})
