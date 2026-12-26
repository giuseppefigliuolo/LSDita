import { describe, expect, it } from 'vitest'
import type { CompletedWorkout, DayType, TrainingProgram } from '../types'
import leadProgram from '../data/training-program-lead-autumn-2026.json'
import salvatoreProgram from '../data/training-program-salvatore-ipertrofia.json'
import { groupHistoryByWeek, historyDayLabel, progressTotals } from './history'

const lead = leadProgram as unknown as TrainingProgram

function run(
  week: number,
  dayOfWeek: string,
  dayType: DayType,
  date: string,
  extra: Partial<CompletedWorkout> = {},
): CompletedWorkout {
  return {
    id: `${week}-${dayOfWeek}-${date}-1`,
    date,
    weekNumber: week,
    dayType,
    dayTitle: dayOfWeek,
    completedAt: `${date}T17:00:00.000Z`,
    durationSeconds: 1800,
    exercisesCompleted: 4,
    exercisesTotal: 5,
    skippedExercises: [],
    ...extra,
  }
}

describe('groupHistoryByWeek', () => {
  it('groups by plan week, the latest week first and the newest session first in each', () => {
    const weeks = groupHistoryByWeek(
      [
        run(8, 'monday', 'finger_strength', '2026-11-23'),
        run(9, 'monday', 'finger_strength', '2026-11-30'),
        run(9, 'tuesday', 'lead', '2026-12-01'),
        run(8, 'thursday', 'boulder', '2026-11-26'),
      ],
      lead,
    )
    expect(weeks.map((w) => w.weekNumber)).toEqual([9, 8])
    expect(weeks[0].workouts.map((w) => w.date)).toEqual(['2026-12-01', '2026-11-30'])
    expect(weeks[1].workouts.map((w) => w.date)).toEqual(['2026-11-26', '2026-11-23'])
  })

  it('names the week after the program and counts its planned sessions, not the daily one', () => {
    const [week] = groupHistoryByWeek([run(9, 'monday', 'finger_strength', '2026-11-30')], lead)
    expect(week.theme).toBe('Scarico 2 · Consolidamento')
    expect(week.dateRange).toBe('30 nov – 6 dic')
    // W9 has seven days, one of them the daily Abrahangs
    expect(week.planned).toBe(6)
    expect(week.done).toBe(1)
  })

  it('counts a planned session done once, only when finished, and never the daily day', () => {
    const [week] = groupHistoryByWeek(
      [
        run(9, 'monday', 'finger_strength', '2026-11-30'),
        // A second run of the same day doesn't count twice
        run(9, 'monday', 'finger_strength', '2026-12-02', { id: '9-monday-2026-12-02-2' }),
        // Interrupted: in the list, not done
        run(9, 'tuesday', 'lead', '2026-12-01', { partial: true }),
        run(9, 'dita', 'finger_strength', '2026-12-01'),
      ],
      lead,
    )
    expect(week.workouts).toHaveLength(4)
    expect(week.done).toBe(1)
  })

  it('counts an optional day in the plan only once it is done', () => {
    const card = salvatoreProgram as unknown as TrainingProgram
    const required = ['monday', 'tuesday', 'thursday', 'friday'].map((day, i) => run(1, day, 'weights', `2026-12-2${i}`))
    const saturday = run(1, 'saturday', 'weights', '2026-12-26')
    expect(groupHistoryByWeek(required, card)[0]).toMatchObject({ done: 4, planned: 4 })
    expect(groupHistoryByWeek([...required, { ...saturday, partial: true }], card)[0]).toMatchObject({ done: 4, planned: 4 })
    expect(groupHistoryByWeek([...required, saturday], card)[0]).toMatchObject({ done: 5, planned: 5 })
  })

  it('keeps weeks the active program does not have, without theme or plan', () => {
    const [week] = groupHistoryByWeek([run(14, 'monday', 'finger_strength', '2026-12-01')], lead)
    expect(week).toMatchObject({ weekNumber: 14, theme: null, dateRange: null, planned: null, done: 0 })
    expect(groupHistoryByWeek([run(2, 'monday', 'finger_strength', '2026-12-01')], null)[0].planned).toBeNull()
  })

  it('is empty without sessions', () => {
    expect(groupHistoryByWeek([], lead)).toEqual([])
  })
})

describe('progressTotals', () => {
  it('adds up finished sessions only, for every total', () => {
    const totals = progressTotals([
      run(9, 'monday', 'finger_strength', '2026-11-30'),
      run(9, 'tuesday', 'lead', '2026-12-01', { durationSeconds: 600, exercisesCompleted: 1, partial: true }),
      run(9, 'thursday', 'boulder', '2026-12-03', { durationSeconds: 1200, exercisesCompleted: 3 }),
    ])
    expect(totals).toEqual({ sessions: 2, seconds: 3000, exercises: 7 })
  })
})

describe('historyDayLabel', () => {
  it('says the day the session started, short', () => {
    expect(historyDayLabel(run(9, 'monday', 'finger_strength', '2026-11-30'))).toBe('lun 30 nov')
  })
})
