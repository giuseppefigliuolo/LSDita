import { describe, expect, it } from 'vitest'
import type { BodyEntry, CompletedWorkout, SetLogEntry, TrainingDay } from '../types'
import { buildWeekReport, describeChange, formatKgChange } from './weekReport'
import { formatWeekRange } from './dateUtils'

/**
 * The card started on Wednesday 2 Dec: week 1 is 2–8 Dec, week 2 is 9–15 Dec.
 * Week 2's sessions straddle the weekend (Wed, Fri, Mon).
 */
const START = '2026-12-02'
const now = new Date(2026, 11, 14, 20) // Monday 14 Dec, just after C

const DAYS = ['a', 'b', 'c'].map((key) => ({ dayOfWeek: key, type: 'weights' as const })) as TrainingDay[]

function log(track: string, date: string, weekNumber: number, sets: SetLogEntry['sets'], name = track): SetLogEntry {
  const runId = String(Date.parse(date))
  return { id: `${track}:${runId}`, track, exerciseName: name, programId: 'chiurazzi_ottobre', weekNumber, date, runId, sets }
}

function workout(day: string, date: string, weekNumber: number, partial = false): CompletedWorkout {
  return {
    id: `${weekNumber}-${day}-${date}-${Date.parse(date)}`, date, weekNumber, dayType: 'weights', dayTitle: day.toUpperCase(),
    completedAt: `${date}T18:00:00.000Z`, durationSeconds: 3600, exercisesCompleted: 7, exercisesTotal: 7, skippedExercises: [], partial,
  }
}

describe('buildWeekReport', () => {
  const entries = [
    // Bench logged since October: past the records' warm-up
    log('panca', '2026-10-21', 0, [{ kg: 70, reps: 6 }], 'Panca piana'),
    log('panca', '2026-10-28', 0, [{ kg: 72.5, reps: 6 }], 'Panca piana'),
    log('panca', '2026-11-10', 0, [{ kg: 75, reps: 6 }], 'Panca piana'),
    log('panca', '2026-12-04', 1, [{ kg: 80, reps: 6 }, { kg: 80, reps: 6 }], 'Panca piana'),
    log('panca', '2026-12-11', 2, [{ kg: 80, reps: 8 }, { kg: 82.5, reps: 6 }], 'Panca piana'),
    log('stacchi', '2026-12-04', 1, [{ kg: 90, reps: 8 }], 'Stacchi rumeni'),
    log('stacchi', '2026-12-11', 2, [{ kg: 90, reps: 8 }], 'Stacchi rumeni'),
    // C on Monday 14: still week 2
    log('curl', '2026-11-16', 0, [{ kg: 20, reps: 10 }], 'Curl'),
    log('curl', '2026-12-14', 2, [{ kg: 22.5, reps: 10 }], 'Curl'),
    log('lat', '2026-12-09', 2, [{ kg: 50, reps: 10 }], 'Lat machine'),
    log('panca', '2026-12-16', 3, [{ kg: 100, reps: 6 }], 'Panca piana'), // next week
  ]
  const body: BodyEntry[] = [
    { id: '1', date: '2026-11-30', weightKg: 78.4 },
    { id: '2', date: '2026-12-03', weightKg: 78 },
    { id: '3', date: '2026-12-10', weightKg: 77.2, vita: 84 },
    { id: '4', date: '2026-12-14', vita: 83.5 },
  ]
  const workouts = [
    workout('a', '2026-12-09', 2),
    workout('b', '2026-12-11', 2),
    workout('c', '2026-12-14', 2),
    workout('a', '2026-12-10', 2), // A done again: still one session of three
    workout('b', '2026-12-12', 3, true),
    workout('c', '2026-12-07', 1), // week 1, same calendar week as A
  ]
  const report = buildWeekReport({
    entries, workouts, body, programId: 'chiurazzi_ottobre', weekNumber: 2, days: DAYS, startDate: START, now,
  })

  it('is the week of the card, from its start, with its sessions done (each once)', () => {
    expect(report).toMatchObject({ weekNumber: 2, start: '2026-12-09', end: '2026-12-15', sessionsDone: 3, sessionsPlanned: 3 })
  })

  it('gives each lift its top set and the change from the week before, or from the last time after a week off', () => {
    expect(report.lifts.map((l) => [l.name, l.best, l.previous, l.change.label])).toEqual([
      ['Lat machine', { kg: 50, reps: 10 }, null, 'nuovo'],
      // The heaviest set, not the 80 × 8 with the higher estimated max
      ['Panca piana', { kg: 82.5, reps: 6 }, { kg: 80, reps: 6 }, '+2,5 kg'],
      ['Stacchi rumeni', { kg: 90, reps: 8 }, { kg: 90, reps: 8 }, '='],
      // Not done in week 1: against 16 Nov, not "nuovo"
      ['Curl', { kg: 22.5, reps: 10 }, { kg: 20, reps: 10 }, '+2,5 kg'],
    ])
  })

  it('lists the records set in this week of the card only', () => {
    // 80 × 8 beats every earlier max; 82.5 × 6 is the most ever at 6 reps
    expect(report.records.map((r) => [r.exerciseName, r.set.kg, r.set.reps, r.kind])).toEqual([
      ['Panca piana', 82.5, 6, 'reps'],
      ['Panca piana', 80, 8, 'max'],
    ])
  })

  it('gives the latest weight of the week against the last one before it', () => {
    expect(report.bodyweight).toEqual({ kg: 77.2, changeKg: -0.8 })
  })

  it('has no weight in a week without one, and no change without an earlier one', () => {
    const base = { entries: [], workouts: [], programId: 'chiurazzi_ottobre', weekNumber: 2, days: DAYS, startDate: START, now }
    const empty = buildWeekReport({ ...base, body: [{ id: 'x', date: '2026-12-08', weightKg: 80 }] })
    expect(empty).toMatchObject({ lifts: [], records: [], bodyweight: null, sessionsDone: 0 })
    const first = buildWeekReport({ ...base, body: [{ id: 'x', date: '2026-12-09', weightKg: 80 }] })
    expect(first.bodyweight).toEqual({ kg: 80, changeKg: null })
  })

  it('without a start date covers Monday to Sunday of the week\'s first session', () => {
    const noStart = buildWeekReport({
      entries, workouts, body, programId: 'chiurazzi_ottobre', weekNumber: 2, days: DAYS, startDate: null, now,
    })
    expect(noStart).toMatchObject({ start: '2026-12-07', end: '2026-12-13' })
  })
})

describe('describeChange', () => {
  it('compares kilos first, then reps', () => {
    expect(describeChange({ kg: 80, reps: 8 }, { kg: 82.5, reps: 6 })).toEqual({ label: '+2,5 kg', tone: 'up' })
    expect(describeChange({ kg: 80, reps: 8 }, { kg: 77.5, reps: 10 })).toEqual({ label: '−2,5 kg', tone: 'down' })
    expect(describeChange({ kg: 80, reps: 8 }, { kg: 80, reps: 7 })).toEqual({ label: '−1 rep', tone: 'down' })
    expect(describeChange({ kg: 80, reps: 8 }, { kg: 80, reps: 8 })).toEqual({ label: '=', tone: 'same' })
    expect(describeChange(null, { kg: 80, reps: 8 })).toEqual({ label: 'nuovo', tone: 'new' })
  })
})

describe('formatting', () => {
  it('writes the week and the weight change in Italian', () => {
    expect(formatWeekRange('2026-12-07', '2026-12-13')).toBe('7–13 dic')
    expect(formatWeekRange('2026-12-28', '2027-01-03')).toBe('28 dic – 3 gen')
    expect(formatKgChange(-0.8)).toBe('−0,8 kg')
    expect(formatKgChange(1.2)).toBe('+1,2 kg')
    expect(formatKgChange(0)).toBe('=')
  })
})
