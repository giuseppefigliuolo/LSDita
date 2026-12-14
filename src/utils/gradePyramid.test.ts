import { describe, expect, it } from 'vitest'
import type { Climb } from '../types'
import {
  buildPyramid,
  canShiftGoal,
  gradeWithArticle,
  pyramidKinds,
  pyramidSends,
  pyramidVerdict,
  rowBlocks,
  shiftGoal,
} from './gradePyramid'

let n = 0
const climb = (grade: string, ascentType: Climb['ascentType'] = 'redpoint', extra: Partial<Climb> = {}): Climb => ({
  id: `c${++n}`,
  date: '2026-11-22',
  name: `Via ${n}`,
  grade,
  style: 'sport',
  ascentType,
  location: 'Ferentillo · Precipizio',
  rating: 3,
  ...extra,
})

describe('grade pyramid', () => {
  it('aims at the grade after the best send, each step twice as wide as the one above', () => {
    const climbs = [
      climb('6b+'),
      climb('6b', 'flash'),
      climb('6b', 'onsight'),
      climb('6b'),
      climb('6a+', 'onsight'),
      climb('7a', 'project'),
    ]
    const p = buildPyramid(climbs, 'crag', 'sends')!
    expect(p).toMatchObject({ goal: '6c', auto: true, best: '6b+', ready: false, done: false })
    expect(p.rows.map((r) => [r.grade, r.need, r.have, r.missing])).toEqual([
      ['6c', 1, 0, 1],
      ['6b+', 2, 1, 1],
      ['6b', 4, 3, 1],
      ['6a+', 8, 1, 7],
    ])
    expect(p.rows[2].sends).toEqual({ onsight: 1, flash: 1, redpoint: 1 })
    expect(pyramidVerdict(p)).toBe('Per il 6c ti mancano 1 × 6b+, 1 × 6b e 7 × 6a+.')
  })

  it('counts a route once, at its best ascent, and leaves out grades off the scale', () => {
    const route = { name: 'Spigolo Giallo', location: 'Ferentillo · Precipizio' }
    const climbs = [
      climb('6b', 'redpoint', { ...route, location: 'ferentillo - settore 2' }),
      climb('6b', 'flash', route),
      climb('6b', 'redpoint', { name: '' }),
      climb('6b', 'redpoint', { name: '' }),
      climb('V4'),
    ]
    const sends = pyramidSends(climbs, 'crag', 'sends')
    expect(sends.map((c) => c.ascentType)).toEqual(['flash', 'redpoint', 'redpoint'])
  })

  it('keeps routes, boulders and the gym apart', () => {
    const climbs = [climb('7a', 'redpoint', { style: 'boulder' }), climb('6a', 'flash', { style: 'gym' }), climb('6b', 'redpoint', { style: 'multipitch' })]
    expect(pyramidKinds(climbs)).toEqual(['crag', 'boulder', 'gym'])
    expect(buildPyramid(climbs, 'crag', 'sends')!.goal).toBe('6b+')
    expect(buildPyramid(climbs, 'boulder', 'sends')!.goal).toBe('7a+')
    expect(buildPyramid(climbs, 'gym', 'sends')!.goal).toBe('6a+')
    // Projects alone don't make a pyramid
    expect(pyramidKinds([climb('7a', 'project')])).toEqual([])
    expect(buildPyramid([climb('7a', 'project')], 'crag', 'sends')).toBeNull()
  })

  it('a vista e flash: only first-go sends, aiming at what you have already sent when there is none yet', () => {
    const climbs = [climb('6c'), climb('6b', 'onsight'), climb('6a+', 'flash')]
    const onsight = buildPyramid(climbs, 'crag', 'onsight')!
    expect(onsight).toMatchObject({ goal: '6b+', best: '6b' })
    expect(onsight.rows.map((r) => r.have)).toEqual([0, 1, 1, 0])

    const noOnsight = buildPyramid([climb('6c')], 'crag', 'onsight')!
    expect(noOnsight).toMatchObject({ goal: '6c', best: null, auto: true })
  })

  it('takes a goal picked by hand, says when it is ready, and when it is done', () => {
    const base = [climb('6b+'), climb('6b+'), ...Array.from({ length: 4 }, () => climb('6b')), ...Array.from({ length: 8 }, () => climb('6a+'))]
    const ready = buildPyramid(base, 'crag', 'sends', '6c')!
    expect(ready).toMatchObject({ goal: '6c', auto: true, ready: true, done: false })
    expect(pyramidVerdict(ready)).toBe('Base completa: il 6c è pronto da provare.')

    const done = buildPyramid([...base, climb('6c')], 'crag', 'sends', '6c')!
    expect(done).toMatchObject({ auto: false, ready: true, done: true })
    expect(pyramidVerdict(done)).toBe('6c chiuso, con tutta la base sotto: piramide completa.')

    const shaky = buildPyramid([climb('6c'), climb('6b+')], 'crag', 'sends', '6c')!
    expect(pyramidVerdict(shaky)).toBe('6c chiuso! Per consolidarlo mancano 1 × 6b+, 4 × 6b e 8 × 6a+.')

    // A grade off the scale falls back to the next grade
    expect(buildPyramid(base, 'crag', 'sends', 'V5')!.goal).toBe('6c')
  })

  it('moves the goal along the scale, keeping room for the base', () => {
    expect(shiftGoal('6c', 1)).toBe('6c+')
    expect(shiftGoal('6c', -1)).toBe('6b+')
    expect(shiftGoal('5a+', -1)).toBe('5a+')
    expect(canShiftGoal('5a+', -1)).toBe(false)
    expect(canShiftGoal('9c', 1)).toBe(false)
    expect(buildPyramid([climb('4')], 'crag', 'sends')!.rows.map((r) => r.grade)).toEqual(['5a+', '5a', '4+', '4'])
  })

  it('draws a step as squares: a vista first, then the ones to do, "+N" past eight', () => {
    const p = buildPyramid([climb('6b+'), climb('6b'), climb('6b', 'onsight'), climb('6b', 'flash')], 'crag', 'sends')!
    expect(rowBlocks(p.rows[2])).toEqual({ filled: ['onsight', 'flash', 'redpoint'], empty: 1, extra: 0 })
    expect(rowBlocks(p.rows[0])).toEqual({ filled: [], empty: 1, extra: 0 })
    const wide = buildPyramid([climb('6b+'), ...Array.from({ length: 11 }, () => climb('6a+'))], 'crag', 'sends')!
    expect(rowBlocks(wide.rows[3])).toEqual({ filled: Array(7).fill('redpoint'), empty: 0, extra: 4 })
  })

  it('puts the right article before a grade', () => {
    expect(gradeWithArticle('6c')).toBe('il 6c')
    expect(gradeWithArticle('8a')).toBe('l’8a')
  })
})
