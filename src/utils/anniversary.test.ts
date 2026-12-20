import { describe, expect, it } from 'vitest'
import type { Climb, CompletedWorkout } from '../types'
import { anniversaryDay, anniversaryDue, anniversaryYears, firstSessionDate } from './anniversary'

const workout = (date: string, extra: Partial<CompletedWorkout> = {}): CompletedWorkout => ({
  id: date,
  date,
  weekNumber: 1,
  dayType: 'finger_strength',
  dayTitle: 'Forza',
  completedAt: `${date}T18:00:00.000Z`,
  durationSeconds: 3600,
  exercisesCompleted: 3,
  exercisesTotal: 3,
  skippedExercises: [],
  ...extra,
})

const climb = (grade: string): Climb => ({
  id: grade,
  date: '2026-06-01',
  name: 'Via',
  grade,
  style: 'sport',
  ascentType: 'redpoint',
  location: 'Falesia',
  rating: 4,
})

describe('firstSessionDate', () => {
  it('takes the earliest finished session and ignores an interrupted one', () => {
    expect(
      firstSessionDate([
        workout('2026-03-02'),
        workout('2025-12-20', { partial: true }),
        workout('2025-12-21'),
      ]),
    ).toBe('2025-12-21')
  })
})

describe('anniversaryDay', () => {
  it('keeps 29 February on the 28th in a year that has no 29th', () => {
    expect(anniversaryDay('2024-02-29', 2025)).toBe('2025-02-28')
    expect(anniversaryDay('2024-02-29', 2028)).toBe('2028-02-29')
  })
})

describe('anniversaryDue', () => {
  const first = workout('2025-12-20')
  const mid = workout('2026-06-01')

  it('is due on the anniversary, with the sessions of the year that ends today', () => {
    expect(anniversaryYears('2025-12-20', '2026-12-20')).toBe(1)
    expect(
      anniversaryDue({
        workouts: [first, mid, workout('2026-12-20')],
        climbs: [climb('6c+'), climb('6b')],
        today: '2026-12-20',
        celebrated: 0,
      }),
    ).toEqual({ years: 1, firstDate: '2025-12-20', sessions: 2, max: '6c+' })
  })

  it('is not due the day before, the day after, nor once that year has been celebrated', () => {
    expect(anniversaryDue({ workouts: [first], climbs: [], today: '2026-12-19', celebrated: 0 })).toBeNull()
    expect(anniversaryDue({ workouts: [first], climbs: [], today: '2026-12-21', celebrated: 0 })).toBeNull()
    expect(anniversaryDue({ workouts: [first], climbs: [], today: '2026-12-20', celebrated: 1 })).toBeNull()
  })
})
