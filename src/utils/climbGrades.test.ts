import { describe, expect, it } from 'vitest'
import type { AscentType, Climb, ClimbStyle } from '../types'
import {
  FONT_GRADES,
  displayGrade,
  gradeForStyle,
  gradeIndex,
  gradeTone,
  maxGrade,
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
