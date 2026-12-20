import { describe, expect, it } from 'vitest'
import type { CompletedWorkout, Exercise, SetLogEntry, TrainingDay, TrainingProgram } from '../types'
import {
  buildManualRun,
  changeSet,
  defaultLogDate,
  estimateSeconds,
  initialDraft,
  newRecords,
  newRunId,
  plannedDate,
  runIdOf,
  runToEdit,
  weekStartDate,
  type ManualExercise,
} from './manualLog'
import { COMPLETE_SECONDS, estimateSessionSeconds, LOG_SECONDS, SETUP_SECONDS } from './sessionDuration'

const lift = (over: Partial<Exercise> = {}): Exercise => ({
  id: 'pull',
  name: 'Trazioni zavorrate',
  description: '',
  equipment: 'pull_up_bar',
  type: 'reps',
  illustration: 'pullups',
  sets: 3,
  repsPerSet: 8,
  hangTime: 3,
  restBetweenReps: 0,
  restBetweenSets: 120,
  track: 'gc-trazioni',
  targetKg: 10,
  ...over,
})

const hang: Exercise = {
  id: 'hang',
  name: 'Trave half crimp',
  description: '',
  equipment: 'hangboard',
  type: 'timed_hang',
  illustration: 'hang',
  sets: 5,
  repsPerSet: 1,
  hangTime: 10,
  restBetweenReps: 0,
  restBetweenSets: 180,
  load: { test: 'cr', percent: 80 },
  weight: '20 kg',
  resolvedLoad: { testLabel: 'CR', percent: 80, reference: 25, total: 20, offload: 48 },
}

const day: TrainingDay = {
  dayOfWeek: 'a',
  type: 'weights',
  title: 'Dorso',
  icon: 'gym',
  description: '',
  exercises: [lift(), hang],
} as TrainingDay

const program = { weeks: [{ weekNumber: 1, theme: '', description: '', days: [day] }] } as unknown as TrainingProgram

const entry = (over: Partial<SetLogEntry>): SetLogEntry => ({
  id: `gc-trazioni:${over.runId}`,
  track: 'gc-trazioni',
  exerciseName: 'Trazioni zavorrate',
  programId: 'chiurazzi_ottobre',
  weekNumber: 1,
  date: '2026-12-01',
  runId: '1',
  sets: [{ kg: 10, reps: 8 }],
  ...over,
})

const run = (over: Partial<CompletedWorkout>): CompletedWorkout => ({
  id: '1-a-2026-12-10-5',
  date: '2026-12-10',
  weekNumber: 1,
  dayType: 'weights',
  dayTitle: 'Dorso',
  completedAt: '2026-12-10T18:00:00.000Z',
  durationSeconds: 0,
  exercisesCompleted: 0,
  exercisesTotal: 0,
  skippedExercises: [],
  ...over,
})

describe('dates', () => {
  it('a week starts 7 days on per week, from the program calendar or the day it was started', () => {
    expect(weekStartDate({ startDate: '2026-10-12' }, null, 3)).toBe('2026-10-26')
    expect(weekStartDate({}, '2026-12-03', 2)).toBe('2026-12-10')
    expect(weekStartDate({}, null, 2)).toBeNull()
  })

  it('a weekday session falls on its weekday within the week, a "quando vuoi" one on none', () => {
    expect(plannedDate('2026-12-07', 'thursday')).toBe('2026-12-10')
    // A week started on a Thursday: its Monday is the 4th day
    expect(plannedDate('2026-12-03', 'monday')).toBe('2026-12-07')
    expect(plannedDate('2026-12-07', 'a')).toBeNull()
  })

  it('the form starts on the run being corrected, else the planned day gone by, never a day to come', () => {
    const today = '2026-12-14'
    expect(defaultLogDate({ existing: '2026-12-02', planned: '2026-12-10', weekStart: null, today })).toBe('2026-12-02')
    expect(defaultLogDate({ planned: '2026-12-10', weekStart: '2026-12-07', today })).toBe('2026-12-10')
    // Planned later this week: today
    expect(defaultLogDate({ planned: '2026-12-17', weekStart: '2026-12-14', today })).toBe(today)
    // A "quando vuoi" session of a week gone by: its last day
    expect(defaultLogDate({ planned: null, weekStart: '2026-11-30', today })).toBe('2026-12-06')
    expect(defaultLogDate({ planned: null, weekStart: '2026-12-14', today })).toBe(today)
  })

  it("a new run's id is the chosen day at the time of saving", () => {
    const id = newRunId('2026-12-10', new Date('2026-12-14T21:30:00'))
    expect(new Date(Number(id))).toEqual(new Date('2026-12-10T21:30:00'))
  })
})

describe('which run the form corrects', () => {
  it('the last finished run of the day, else an interrupted one; a daily day always adds one', () => {
    const older = run({ id: '1-a-2026-12-08-1', date: '2026-12-08', completedAt: '2026-12-08T18:00:00.000Z' })
    const newer = run({ id: '1-a-2026-12-10-2', completedAt: '2026-12-10T18:00:00.000Z' })
    const partial = run({ id: '1-a-2026-12-11-3', date: '2026-12-11', completedAt: '2026-12-11T18:00:00.000Z', partial: true })
    expect(runToEdit([older, newer, partial], 1, day)?.id).toBe(newer.id)
    expect(runToEdit([partial], 1, day)?.id).toBe(partial.id)
    expect(runToEdit([], 1, day)).toBeNull()
    expect(runToEdit([newer], 1, { ...day, daily: true })).toBeNull()
  })

  it("reads a run's set-log id from its own id; a run only marked done has none", () => {
    expect(runIdOf(run({}), 1, 'a')).toBe('5')
    expect(runIdOf(run({ id: '1-a-2026-12-10' }), 1, 'a')).toBeNull()
  })
})

describe('the form', () => {
  it('a new run starts as planned: the lift from last time, the hangboard as on the card', () => {
    const draft = initialDraft({
      day,
      program,
      programId: 'chiurazzi_ottobre',
      entries: [entry({ runId: '1', sets: [{ kg: 12.5, reps: 8 }] })],
      existing: null,
      existingRunId: null,
    })
    expect(draft[0]).toMatchObject({ done: true, sets: [{ kg: 12.5, reps: 8 }, { kg: 12.5, reps: 8 }, { kg: 12.5, reps: 8 }] })
    expect(draft[1]).toMatchObject({ done: true, setsDone: 5, loadAdjust: 0 })
  })

  it('a run being corrected opens as it was saved', () => {
    const existing = run({
      exercises: [{ exerciseId: 'hang', name: 'Trave half crimp', setsDone: 4, setsPlanned: 5, load: { total: 22, offload: 46, planned: 20 } }],
      skippedExercises: ['pull'],
    })
    const draft = initialDraft({ day, program, programId: 'chiurazzi_ottobre', entries: [], existing, existingRunId: '5' })
    expect(draft[0].done).toBe(false)
    expect(draft[1]).toMatchObject({ done: true, setsDone: 4, loadAdjust: 2 })
  })

  it('a set changed carries its kilos to the sets after it not touched yet', () => {
    const sets = [{ kg: 10, reps: 8 }, { kg: 10, reps: 8 }, { kg: 10, reps: 6 }]
    const first = changeSet(sets, [], 0, { kg: 12, reps: 7 })
    // The reps follow where they were the same as the set changed
    expect(first.sets).toEqual([{ kg: 12, reps: 7 }, { kg: 12, reps: 7 }, { kg: 12, reps: 6 }])
    const second = changeSet(first.sets, first.touched, 2, { kg: 12, reps: 5 })
    const again = changeSet(second.sets, second.touched, 0, { kg: 14, reps: 7 })
    // Set 3 was written by hand: it stays
    expect(again.sets).toEqual([{ kg: 14, reps: 7 }, { kg: 14, reps: 7 }, { kg: 12, reps: 5 }])
  })

  it('estimates the time from the sets done, the time hung from the timed ones only', () => {
    const states: ManualExercise[] = [
      { done: true, useAlternative: false, sets: [{ kg: 10, reps: 8 }, { kg: 10, reps: 8 }], setsDone: 0, loadAdjust: 0 },
      { done: true, useAlternative: false, sets: [], setsDone: 4, loadAdjust: 0 },
    ]
    // Estimated like the plan: the pull-ups' warm-up from the 10 kg written
    // (bodyweight × 5, +5 kg × 3), their 2 sets, then the hang's 4
    const done = [{ ...lift(), sets: 2 }, { ...hang, sets: 4 }]
    const duration = estimateSessionSeconds(done, { workKg: (e) => (e.track ? 10 : undefined) })
    expect(estimateSeconds(day, states)).toEqual({ duration, hang: 40 })
    expect(duration).toBe(
      SETUP_SECONDS + (5 + 3) * 3 + 2 * 60 + 2 * (8 * 3 + LOG_SECONDS) + 120 +
        COMPLETE_SECONDS + 180 + SETUP_SECONDS + 4 * 10 + 3 * 180,
    )
  })
})

describe('saving', () => {
  const states: ManualExercise[] = [
    { done: true, useAlternative: false, sets: [{ kg: 12, reps: 8 }, { kg: 12, reps: 7 }], setsDone: 0, loadAdjust: 0 },
    { done: true, useAlternative: false, sets: [], setsDone: 5, loadAdjust: -2 },
  ]

  it('writes the run with its exercises and load as hung, and one set-log entry per lift', () => {
    const { workout, entries } = buildManualRun({
      day,
      week: 1,
      programId: 'chiurazzi_ottobre',
      date: '2026-12-10',
      runId: '99',
      states,
      feeling: 4,
      existing: null,
      now: new Date('2026-12-14T21:00:00'),
    })
    expect(workout).toMatchObject({
      id: '1-a-2026-12-10-99',
      date: '2026-12-10',
      programId: 'chiurazzi_ottobre',
      manual: true,
      feeling: 4,
      exercisesCompleted: 2,
      exercisesTotal: 2,
      skippedExercises: [],
      hangSeconds: 50,
    })
    expect(workout.partial).toBeUndefined()
    expect(workout.exercises?.[1]).toMatchObject({ setsDone: 5, load: { total: 18, offload: 50, planned: 20 } })
    expect(entries).toEqual([
      {
        id: 'gc-trazioni:99',
        track: 'gc-trazioni',
        exerciseName: 'Trazioni zavorrate',
        programId: 'chiurazzi_ottobre',
        weekNumber: 1,
        date: '2026-12-10',
        runId: '99',
        sets: [{ kg: 12, reps: 8 }, { kg: 12, reps: 7 }],
      },
    ])
  })

  it('an exercise unticked is skipped, and its lift leaves the log', () => {
    const { workout, entries } = buildManualRun({
      day,
      week: 1,
      programId: 'chiurazzi_ottobre',
      date: '2026-12-10',
      runId: '99',
      states: [{ ...states[0], done: false }, states[1]],
      feeling: 3,
      existing: null,
    })
    expect(workout.skippedExercises).toEqual(['pull'])
    expect(workout.exercisesCompleted).toBe(1)
    expect(entries).toEqual([])
  })

  it('a record set in the run is celebrated once, its best per lift; a correction does not again', () => {
    const history = ['2026-11-01', '2026-11-08', '2026-11-15'].map((date, i) =>
      entry({ runId: String(i + 1), id: `gc-trazioni:${i + 1}`, date, sets: [{ kg: 10, reps: 8 }] }),
    )
    const mine = entry({ runId: '9', id: 'gc-trazioni:9', date: '2026-12-10', sets: [{ kg: 12, reps: 8 }, { kg: 14, reps: 8 }] })
    const after = [...history, mine]
    const records = newRecords(history, after, '9')
    expect(records).toHaveLength(1)
    expect(records[0].set).toEqual({ kg: 14, reps: 8 })
    expect(newRecords(after, after, '9')).toEqual([])
  })
})
