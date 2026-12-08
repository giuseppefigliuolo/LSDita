import { describe, expect, it } from 'vitest'
import type { CompletedWorkout } from '../types'
import { formatWeekHang, hangSecondsThisWeek } from './weekHang'

const session = (date: string, hangSeconds?: number, extra: Partial<CompletedWorkout> = {}): CompletedWorkout => ({
  id: `${date}-${hangSeconds}`,
  date,
  weekNumber: 10,
  dayType: 'finger_strength',
  dayTitle: 'Forza',
  completedAt: `${date}T18:00:00.000Z`,
  durationSeconds: 2400,
  exercisesCompleted: 4,
  exercisesTotal: 4,
  skippedExercises: [],
  ...(hangSeconds === undefined ? {} : { hangSeconds }),
  ...extra,
})

// Tuesday 8 December 2026: the week runs from Monday 7 to Sunday 13
const TUESDAY = new Date(2026, 11, 8, 10)

describe('hangSecondsThisWeek', () => {
  it('adds up the sessions from Monday to Sunday of this week', () => {
    const workouts = [
      session('2026-12-06', 999), // last Sunday
      session('2026-12-07', 410), // Monday
      session('2026-12-08', 340),
      session('2026-12-13', 50), // Sunday, if the phone's date says so already
      session('2026-12-14', 999), // next Monday
    ]
    expect(hangSecondsThisWeek(workouts, TUESDAY)).toBe(800)
  })

  it('is the same on Monday morning and on Sunday night', () => {
    const workouts = [session('2026-12-07', 410), session('2026-12-13', 50), session('2026-12-06', 999)]
    expect(hangSecondsThisWeek(workouts, new Date(2026, 11, 7, 0, 5))).toBe(460)
    expect(hangSecondsThisWeek(workouts, new Date(2026, 11, 13, 23, 55))).toBe(460)
  })

  it('reads the week across the turn of the month and of the year', () => {
    // Thursday 31 December 2026: Monday 28 December to Sunday 3 January
    const workouts = [session('2026-12-27', 999), session('2026-12-28', 60), session('2027-01-03', 30), session('2027-01-04', 999)]
    expect(hangSecondsThisWeek(workouts, new Date(2026, 11, 31, 12))).toBe(90)
  })

  it('leaves out interrupted sessions, sessions from before 1.19.0 and broken values', () => {
    const workouts = [
      session('2026-12-07', 300),
      session('2026-12-08', 120, { partial: true }),
      session('2026-12-08'),
      session('2026-12-08', Number.NaN),
      session('2026-12-08', -40),
      session('', 500),
    ]
    expect(hangSecondsThisWeek(workouts, TUESDAY)).toBe(300)
  })

  it('is 0 with no sessions', () => {
    expect(hangSecondsThisWeek([], TUESDAY)).toBe(0)
  })
})

describe('formatWeekHang', () => {
  it('writes the time like the end-of-session tile', () => {
    expect(formatWeekHang(750)).toBe('12′30″')
    expect(formatWeekHang(45)).toBe('45″')
    expect(formatWeekHang(3900)).toBe('1h 05′')
  })

  it('writes 0′ for a week with nothing hung', () => {
    expect(formatWeekHang(0)).toBe('0′')
  })
})
