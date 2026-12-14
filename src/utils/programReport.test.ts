import { describe, expect, it } from 'vitest'
import lead from '../data/training-program-lead-autumn-2026.json'
import type { Climb, CompletedWorkout, SetLogEntry, TrainingProgram } from '../types'
import { buildProgramReport, isNewMax, programPeriod, reportLifts, reportTests } from './programReport'
import { posterRows } from '../components/report/programReportImage'
import { validateProgram } from './validateProgram'

const program = lead as unknown as TrainingProgram

const entry = (track: string, date: string, sets: { kg: number; reps: number }[], programId = 'lead_autumn_2026'): SetLogEntry => ({
  id: `${track}:${date}`,
  track,
  exerciseName: 'Trazioni zavorrate',
  programId: programId as SetLogEntry['programId'],
  weekNumber: 1,
  date,
  runId: date,
  sets,
})

const workout = (id: string, date: string, extra: Partial<CompletedWorkout> = {}): CompletedWorkout => ({
  id,
  date,
  weekNumber: 1,
  programId: 'lead_autumn_2026',
  dayType: 'finger_strength',
  dayTitle: 'Forza',
  completedAt: `${date}T12:00:00.000Z`,
  durationSeconds: 1800,
  exercisesCompleted: 1,
  exercisesTotal: 1,
  skippedExercises: [],
  ...extra,
})

const climb = (id: string, date: string, grade: string, ascentType: Climb['ascentType'] = 'redpoint'): Climb => ({
  id, date, name: id, grade, style: 'sport', ascentType, location: 'Ferentillo', rating: 3,
})

describe('Bilancio del programma', () => {
  it('keeps the Lead program valid with its "E adesso" points', () => {
    expect(validateProgram(program)).toMatchObject({ ok: true })
    expect(program.next!.length).toBeGreaterThan(0)
  })

  it('runs from the fixed start for all the weeks', () => {
    expect(programPeriod(program, null)).toEqual({ start: '2026-10-05', end: '2026-12-20' })
  })

  it('compares each test from its first result to its last, the free-text ones as they were written', () => {
    const tests = reportTests(program, {
      lead_autumn_2026: { final: { cr_open_hand: '75', fall_ladder: '4 · ansia 3' }, w0: { fall_ladder: '2 · ansia 6' } },
    })
    const open = tests.find((t) => t.id === 'cr_open_hand')!
    // Week 0 is the program's own pre-filled 69,5
    expect(open).toMatchObject({ fromLabel: 'Sett. 0', from: '69,5', toLabel: 'Finale', to: '75', diff: 5.5, trend: 'better' })
    expect(tests.find((t) => t.id === 'fall_ladder')).toMatchObject({ from: '2 · ansia 6', to: '4 · ansia 3', diff: null })
    // One result only: nothing to compare
    expect(tests.find((t) => t.id === 'pullups_max')).toBeUndefined()
  })

  it("takes each lift from its first session to its best, not its last (an easier week isn't a step back)", () => {
    const lifts = reportLifts(
      [
        entry('t', '2026-10-13', [{ kg: 8, reps: 5 }]),
        entry('t', '2026-11-24', [{ kg: 14, reps: 5 }]),
        entry('t', '2026-12-08', [{ kg: 12, reps: 5 }]),
        entry('gc', '2026-12-08', [{ kg: 80, reps: 6 }], 'chiurazzi_ottobre'),
      ],
      'lead_autumn_2026',
    )
    expect(lifts).toEqual([{ name: 'Trazioni zavorrate', from: '8 kg × 5', to: '14 kg × 5', change: '+6 kg', trend: 'better' }])
  })

  it('counts the sessions, the minutes hung, the climbs of its weeks and a new hardest send', () => {
    const report = buildProgramReport({
      program,
      userStart: null,
      results: {},
      workouts: [
        workout('a', '2026-10-12', { hangSeconds: 600 }),
        workout('b', '2026-12-07', {
          hangSeconds: 300,
          exercises: [{ exerciseId: 'x', name: 'Trave mano aperta 20 mm', setsDone: 3, setsPlanned: 3, load: { total: 60, offload: 7 } }],
        }),
        workout('c', '2026-12-09', { programId: 'chiurazzi_ottobre', hangSeconds: 900 }),
      ],
      entries: [],
      climbs: [climb('old', '2026-09-01', '6a+'), climb('new', '2026-11-15', '6b'), climb('proj', '2026-11-20', '6c', 'project')],
      today: '2026-12-11',
    })!
    expect(report).toMatchObject({ sessions: 2, hangMinutes: 15, finished: false, climbs: { count: 2, max: '6b', maxBefore: '6a+' } })
    expect(isNewMax(report)).toBe(true)
    expect(report.hangs).toEqual([])
    expect(posterRows(report).length).toBeGreaterThan(0)
  })

  it("leaves out the sessions saved with no program that aren't the program's: a gym day, another program's kind of day", () => {
    const old = { programId: undefined }
    const report = buildProgramReport({
      program,
      userStart: null,
      results: {},
      workouts: [
        workout('lead', '2026-10-14', { ...old, dayType: 'lead', dayTitle: 'Lead' }),
        workout('gym', '2026-10-15', { ...old, dayType: 'weights', dayTitle: 'Giorno A' }),
        workout('travel', '2026-10-16', { ...old, dayType: 'power_endurance', dayTitle: 'Resistenza' }),
        workout('before', '2026-09-30', { ...old, dayType: 'lead', dayTitle: 'Lead' }),
      ],
      entries: [],
      climbs: [],
      today: '2026-12-11',
    })!
    expect(report.sessions).toBe(1)
  })
})
