import { describe, expect, it } from 'vitest'
import type { AscentType, Climb, ClimbStyle } from '../types'
import { formatAscent, frenchGrade, gradeIndex, gradeTone, maxGrade, newMaxAfterSave } from './climbGrades'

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
      climb('7a', 'boulder', 'project'),
    ]
    expect(maxGrade(climbs)).toBe('6b')
    expect(maxGrade([climb('6a', 'boulder', 'project')])).toBeNull()
  })

  it('counts onsight, flash and redpoint', () => {
    expect(maxGrade([climb('6a', 'sport', 'onsight')])).toBe('6a')
    expect(maxGrade([climb('6a+', 'trad', 'flash')])).toBe('6a+')
    expect(maxGrade([climb('6b', 'boulder', 'redpoint')])).toBe('6b')
  })

  it('puts routes and boulders on one scale', () => {
    const climbs = [
      climb('6b', 'sport'),
      climb('6c', 'multipitch'),
      climb('6a+', 'gym'),
      climb('7a', 'boulder'),
      climb('6b+', 'boulder'),
    ]
    expect(maxGrade(climbs)).toBe('7a')
    expect(maxGrade(climbs.slice(0, 3))).toBe('6c')
  })

  it('is null with no climbs', () => {
    expect(maxGrade([])).toBeNull()
  })

  it('reads Font boulder grades from v1.9.0–v1.9.2 on the French scale', () => {
    const climbs = [climb('6B+', 'boulder'), climb('6b', 'sport'), climb('5+', 'boulder')]
    expect(maxGrade(climbs)).toBe('6b+')
    expect(maxGrade([climb('7A', 'boulder'), climb('7a', 'sport')])).toBe('7a')
  })
})

describe('frenchGrade', () => {
  it('lowercases Font letters', () => {
    expect(frenchGrade('6B+')).toBe('6b+')
    expect(frenchGrade('7A')).toBe('7a')
    expect(frenchGrade('8C+')).toBe('8c+')
    expect(frenchGrade('9A')).toBe('9a')
  })

  it('reads Font grades without a letter as the easiest of their number', () => {
    expect(frenchGrade('5')).toBe('5a')
    expect(frenchGrade('5+')).toBe('5a+')
    expect(frenchGrade('4')).toBe('4')
  })

  it('keeps French grades as they are', () => {
    for (const g of ['4', '4+', '5a', '5c+', '6b', '7a+', '9c']) {
      expect(frenchGrade(g)).toBe(g)
    }
  })

  it('orders converted grades with the French ones', () => {
    expect(gradeIndex('6B+')).toBe(gradeIndex('6b+'))
    expect(gradeIndex('5')).toBeGreaterThan(gradeIndex('4+'))
    expect(gradeIndex('5+')).toBeLessThan(gradeIndex('5b'))
  })

  it('does not crash on a missing or unknown grade', () => {
    const broken = { ...climb('6a', 'boulder'), grade: undefined as unknown as string }
    expect(() => maxGrade([broken])).not.toThrow()
    expect(maxGrade([broken, climb('V5', 'boulder')])).toBeNull()
    expect(gradeIndex('V5')).toBe(-1)
  })
})

describe('gradeTone', () => {
  it('colours Font grades like their French reading', () => {
    expect(gradeTone('6B')).toEqual(gradeTone('6b'))
    expect(gradeTone('5+')).toEqual(gradeTone('5a+'))
    expect(gradeTone('8A')).toEqual(gradeTone('8a'))
  })

  it('falls back for unknown grades', () => {
    expect(gradeTone('V5')).toEqual(gradeTone('9z'))
    expect(gradeTone('V5')).not.toEqual(gradeTone('6a'))
  })
})

describe('newMaxAfterSave', () => {
  const base = () => [climb('6b', 'sport'), climb('6c', 'sport', 'onsight'), climb('6b', 'boulder')]

  it('celebrates a new send harder than the max', () => {
    expect(newMaxAfterSave(base(), climb('6c+', 'sport', 'flash'))).toEqual({
      grade: '6c+',
      previous: '6c',
    })
  })

  it('celebrates a boulder and a route against the same max', () => {
    expect(newMaxAfterSave(base(), climb('7a', 'boulder', 'flash'))).toEqual({
      grade: '7a',
      previous: '6c',
    })
    expect(newMaxAfterSave(base(), climb('6c', 'boulder', 'flash'))).toBeNull()
    expect(newMaxAfterSave([climb('7a', 'boulder')], climb('7a+', 'sport', 'flash'))).toEqual({
      grade: '7a+',
      previous: '7a',
    })
  })

  it('celebrates a project turned into a send', () => {
    const project = climb('7a', 'sport', 'project')
    const before = [...base(), project]
    expect(newMaxAfterSave(before, { ...project, ascentType: 'redpoint', attempts: 6 })).toEqual({
      grade: '7a',
      previous: '6c',
    })
  })

  it('does not celebrate projects or easier sends', () => {
    expect(newMaxAfterSave(base(), climb('7a', 'sport', 'project'))).toBeNull()
    expect(newMaxAfterSave(base(), climb('6a', 'boulder', 'flash'))).toBeNull()
  })

  it('does not celebrate matching the max', () => {
    expect(newMaxAfterSave(base(), climb('6c', 'multipitch', 'redpoint'))).toBeNull()
  })

  it('does not celebrate the first send', () => {
    expect(newMaxAfterSave([], climb('7a', 'sport', 'onsight'))).toBeNull()
    const onlyProject = climb('6a', 'boulder', 'project')
    expect(newMaxAfterSave([onlyProject], climb('7a', 'boulder', 'flash'))).toBeNull()
    expect(newMaxAfterSave([onlyProject], { ...onlyProject, ascentType: 'redpoint' })).toBeNull()
  })

  it('reads Font boulder grades on the French scale', () => {
    const legacy = [climb('6B', 'boulder'), climb('6a', 'sport')]
    expect(newMaxAfterSave(legacy, climb('6b', 'sport', 'flash'))).toBeNull()
    expect(newMaxAfterSave(legacy, climb('6b+', 'boulder', 'flash'))).toEqual({
      grade: '6b+',
      previous: '6b',
    })
    const legacyProject = climb('7A', 'boulder', 'project')
    expect(
      newMaxAfterSave([...legacy, legacyProject], { ...legacyProject, ascentType: 'redpoint' }),
    ).toEqual({ grade: '7a', previous: '6b' })
  })

  it('does not celebrate editing a climb that was already a send', () => {
    const sent = climb('6c', 'sport', 'redpoint')
    const before = [climb('6b', 'sport'), sent]
    expect(newMaxAfterSave(before, { ...sent, grade: '7a' })).toBeNull()
    expect(newMaxAfterSave(before, { ...sent, ascentType: 'flash' })).toBeNull()
  })
})

describe('formatAscent', () => {
  it('shows attempts count for redpoints and projects when greater than 0', () => {
    expect(formatAscent('redpoint', 4)).toBe('Lavorato 4T')
    expect(formatAscent('project', 7)).toBe('Progetto 7T')
    expect(formatAscent('redpoint', 0)).toBe('Lavorato')
    expect(formatAscent('project')).toBe('Progetto')
  })

  it('ignores attempts for onsight and flash', () => {
    expect(formatAscent('onsight', 1)).toBe('A vista')
    expect(formatAscent('flash', 2)).toBe('Flash')
  })
})
