import { describe, expect, it } from 'vitest'
import type { BodyEntry, CompletedWorkout, SetLogEntry } from '../types'
import { buildWeekReport, describeChange, formatKgChange, formatWeekRange } from './weekReport'

const now = new Date(2026, 11, 10) // Thursday 10 Dec 2026: the week is 7–13 Dec

function log(track: string, date: string, sets: SetLogEntry['sets'], name = track): SetLogEntry {
  const runId = String(Date.parse(date))
  return { id: `${track}:${runId}`, track, exerciseName: name, programId: 'chiurazzi_ottobre', weekNumber: 1, date, runId, sets }
}

function workout(date: string, partial = false): CompletedWorkout {
  return {
    id: date, date, weekNumber: 2, dayType: 'weights', dayTitle: 'A', completedAt: `${date}T18:00:00.000Z`,
    durationSeconds: 3600, exercisesCompleted: 7, exercisesTotal: 7, skippedExercises: [], partial,
  }
}

describe('buildWeekReport', () => {
  const entries = [
    // Bench logged since November: past the records' 3-week warm-up
    log('panca', '2026-11-10', [{ kg: 75, reps: 6 }], 'Panca piana'),
    log('panca', '2026-12-01', [{ kg: 80, reps: 6 }, { kg: 80, reps: 6 }], 'Panca piana'),
    log('panca', '2026-12-08', [{ kg: 80, reps: 8 }, { kg: 82.5, reps: 6 }], 'Panca piana'),
    log('stacchi', '2026-12-09', [{ kg: 90, reps: 8 }], 'Stacchi rumeni'),
    log('stacchi', '2026-12-02', [{ kg: 90, reps: 8 }], 'Stacchi rumeni'),
    log('lat', '2026-12-10', [{ kg: 50, reps: 10 }], 'Lat machine'),
    log('panca', '2026-12-14', [{ kg: 100, reps: 6 }], 'Panca piana'), // next week
  ]
  const body: BodyEntry[] = [
    { id: '1', date: '2026-11-30', weightKg: 78.4 },
    { id: '2', date: '2026-12-03', weightKg: 78 },
    { id: '3', date: '2026-12-09', weightKg: 77.2, vita: 84 },
    { id: '4', date: '2026-12-10', vita: 83.5 },
  ]
  const report = buildWeekReport({
    entries,
    workouts: [workout('2026-12-08'), workout('2026-12-09'), workout('2026-12-10', true), workout('2026-12-04')],
    body,
    sessionsPlanned: 3,
    now,
  })

  it('covers Monday to Sunday and counts the finished sessions', () => {
    expect(report).toMatchObject({ start: '2026-12-07', end: '2026-12-13', sessionsDone: 2, sessionsPlanned: 3 })
  })

  it('gives each lift its best set and the change from last week', () => {
    expect(report.lifts.map((l) => [l.name, l.best, l.previous, l.change.label])).toEqual([
      ['Panca piana', { kg: 80, reps: 8 }, { kg: 80, reps: 6 }, '+2 rep'],
      ['Stacchi rumeni', { kg: 90, reps: 8 }, { kg: 90, reps: 8 }, '='],
      ['Lat machine', { kg: 50, reps: 10 }, null, 'nuovo'],
    ])
  })

  it('lists the records set this week only', () => {
    // 80 × 8 beats last week's max; 82.5 × 6 is the most ever at 6 reps
    expect(report.records.map((r) => [r.exerciseName, r.set.kg, r.set.reps, r.kind])).toEqual([
      ['Panca piana', 82.5, 6, 'reps'],
      ['Panca piana', 80, 8, 'max'],
    ])
  })

  it('gives the latest weight of the week against the last one before it', () => {
    expect(report.bodyweight).toEqual({ kg: 77.2, changeKg: -0.8 })
  })

  it('has no weight in a week without one, and no change without an earlier one', () => {
    const empty = buildWeekReport({ entries: [], workouts: [], body: [{ id: 'x', date: '2026-12-01', weightKg: 80 }], sessionsPlanned: 3, now })
    expect(empty).toMatchObject({ lifts: [], records: [], bodyweight: null, sessionsDone: 0 })
    const first = buildWeekReport({ entries: [], workouts: [], body: [{ id: 'x', date: '2026-12-08', weightKg: 80 }], sessionsPlanned: 3, now })
    expect(first.bodyweight).toEqual({ kg: 80, changeKg: null })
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
