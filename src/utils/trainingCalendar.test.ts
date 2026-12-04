import { describe, expect, it } from 'vitest'
import type { Climb, CompletedWorkout } from '../types'
import {
  buildCalendarMonth,
  groupByDate,
  romeISODate,
  shiftMonth,
  workoutDate,
} from './trainingCalendar'

function workout(patch: Partial<CompletedWorkout>): CompletedWorkout {
  return {
    id: 'w',
    date: '2026-12-01',
    weekNumber: 9,
    dayType: 'finger_strength',
    dayTitle: 'Max hangs',
    completedAt: '2026-12-01T18:00:00.000Z',
    durationSeconds: 1800,
    exercisesCompleted: 4,
    exercisesTotal: 4,
    skippedExercises: [],
    ...patch,
  }
}

function climb(patch: Partial<Climb>): Climb {
  return {
    id: 'c',
    date: '2026-12-02',
    name: 'Via',
    grade: '6b',
    style: 'sport',
    ascentType: 'redpoint',
    location: 'Ferentillo',
    rating: 3,
    ...patch,
  }
}

describe('romeISODate', () => {
  it('gives the Italian calendar day, not the UTC one', () => {
    // 23:30 UTC on 30 Nov is 00:30 on 1 Dec in Rome
    expect(romeISODate(new Date('2026-11-30T23:30:00.000Z'))).toBe('2026-12-01')
    // Summer time: 22:30 UTC is already the next day
    expect(romeISODate(new Date('2026-07-14T22:30:00.000Z'))).toBe('2026-07-15')
  })
})

describe('workoutDate', () => {
  it('uses the local day the session started on', () => {
    // Started at 23:50 on the 1st, finished after midnight: still the 1st
    expect(workoutDate(workout({ date: '2026-12-01', completedAt: '2026-12-01T23:20:00.000Z' }))).toBe('2026-12-01')
  })

  it('falls back to the completion day in Italy for a malformed date', () => {
    expect(workoutDate(workout({ date: 'ieri', completedAt: '2026-11-30T23:30:00.000Z' }))).toBe('2026-12-01')
    expect(workoutDate(workout({ date: undefined as unknown as string, completedAt: 'nope' }))).toBeNull()
  })
})

describe('shiftMonth', () => {
  it('crosses year boundaries both ways', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 })
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 })
    expect(shiftMonth(2026, 5, -18)).toEqual({ year: 2024, month: 11 })
  })
})

describe('groupByDate', () => {
  it('orders sessions by time and climbs hardest first', () => {
    const late = workout({ id: 'late', completedAt: '2026-12-01T19:00:00.000Z' })
    const early = workout({ id: 'early', completedAt: '2026-12-01T08:00:00.000Z' })
    const easy = climb({ id: 'easy', grade: '5c' })
    const hard = climb({ id: 'hard', grade: '7a', ascentType: 'project' })
    const byDate = groupByDate([late, early], [easy, hard])
    expect(byDate.get('2026-12-01')?.workouts.map((w) => w.id)).toEqual(['early', 'late'])
    expect(byDate.get('2026-12-02')?.climbs.map((c) => c.id)).toEqual(['hard', 'easy'])
  })

  it('skips climbs without a readable date', () => {
    const byDate = groupByDate([], [climb({ date: '' }), climb({ date: 42 as unknown as string })])
    expect(byDate.size).toBe(0)
  })
})

describe('buildCalendarMonth', () => {
  it('lays out December 2026 Monday first', () => {
    // 1 Dec 2026 is a Tuesday, 31 Dec a Thursday
    const { cells } = buildCalendarMonth(2026, 11, [], [], '2026-12-03')
    expect(cells).toHaveLength(35)
    expect(cells[0]).toBeNull()
    expect(cells[1]?.iso).toBe('2026-12-01')
    expect(cells[31]?.iso).toBe('2026-12-31')
    expect(cells.slice(32)).toEqual([null, null, null])
  })

  it('needs no padding for a month starting on Monday', () => {
    // 1 Feb 2027 is a Monday; 28 days fill exactly four weeks
    const { cells } = buildCalendarMonth(2027, 1, [], [], '2026-12-03')
    expect(cells).toHaveLength(28)
    expect(cells.every((c) => c !== null)).toBe(true)
  })

  it('pads a month starting on Sunday with six blanks', () => {
    // 1 Nov 2026 is a Sunday
    const { cells } = buildCalendarMonth(2026, 10, [], [], '2026-12-03')
    expect(cells.slice(0, 6)).toEqual([null, null, null, null, null, null])
    expect(cells[6]?.dayNum).toBe(1)
    expect(cells).toHaveLength(42)
  })

  it('marks today and the future', () => {
    const { cells } = buildCalendarMonth(2026, 11, [], [], '2026-12-03')
    const day = (n: number) => cells.find((c) => c?.dayNum === n)!
    expect(day(3).isToday).toBe(true)
    expect(day(2).isToday).toBe(false)
    expect(day(3).isFuture).toBe(false)
    expect(day(4).isFuture).toBe(true)
  })

  it('puts sessions and climbs on their days, with the hardest send', () => {
    const workouts = [
      workout({ id: 'a', date: '2026-12-01' }),
      workout({ id: 'b', date: '2026-12-01', dayType: 'mobility', completedAt: '2026-12-01T19:00:00.000Z' }),
      workout({ id: 'p', date: '2026-12-02', partial: true }),
      workout({ id: 'nov', date: '2026-11-30' }),
    ]
    const climbs = [
      climb({ id: 'sent', date: '2026-12-02', grade: '6c' }),
      climb({ id: 'proj', date: '2026-12-02', grade: '7b', ascentType: 'project' }),
      climb({ id: 'onlyproj', date: '2026-12-03', grade: '7a', ascentType: 'project' }),
    ]
    const { cells, summary } = buildCalendarMonth(2026, 11, workouts, climbs, '2026-12-05')
    const day = (n: number) => cells.find((c) => c?.dayNum === n)!

    expect(day(1).workouts.map((w) => w.id)).toEqual(['a', 'b'])
    expect(day(2).workouts.map((w) => w.id)).toEqual(['p'])
    // Projects never count as the day's grade
    expect(day(2).topGrade).toBe('6c')
    expect(day(3).climbs).toHaveLength(1)
    expect(day(3).topGrade).toBeNull()
    // Last month's session stays out
    expect(cells.flatMap((c) => c?.workouts ?? []).map((w) => w.id)).not.toContain('nov')

    // 1–5 Dec are past or today: the 1st, 2nd and 3rd are busy, the 4th and 5th rest
    expect(summary).toEqual({ sessions: 2, partial: 1, climbDays: 2, restDays: 2 })
  })

  it('reads an old Font boulder grade as French', () => {
    const { cells } = buildCalendarMonth(
      2026, 11, [], [climb({ date: '2026-12-01', grade: '6B+', style: 'boulder', ascentType: 'flash' })], '2026-12-03',
    )
    expect(cells[1]?.topGrade).toBe('6b+')
  })

  it('counts no rest days in a future month', () => {
    const workouts = [workout({ date: '2026-12-01' })]
    expect(buildCalendarMonth(2027, 0, workouts, [], '2026-12-03').summary.restDays).toBe(0)
  })

  it('counts rest only from the first session or climb ever logged', () => {
    // Nothing logged yet: no rest days at all
    expect(buildCalendarMonth(2026, 11, [], [], '2026-12-10').summary.restDays).toBe(0)
    // First climb on the 4th: the 1st–3rd don't count, the 5th–10th do
    const climbs = [climb({ date: '2026-12-04' })]
    expect(buildCalendarMonth(2026, 11, [], climbs, '2026-12-10').summary.restDays).toBe(6)
    // A month before the first activity has no rest days either
    expect(buildCalendarMonth(2026, 10, [], climbs, '2026-12-10').summary.restDays).toBe(0)
  })
})
