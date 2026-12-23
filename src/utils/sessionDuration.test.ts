import { describe, expect, it } from 'vitest'
import type { Exercise, TrainingProgram } from '../types'
import chiurazzi from '../data/training-program-chiurazzi-ottobre.json'
import home from '../data/training-program.json'
import lead from '../data/training-program-lead-autumn-2026.json'
import girlfriend from '../data/training-program-girlfriend.json'
import hypertrophy from '../data/training-program-hypertrophy.json'
import margherita from '../data/training-program-margherita.json'
import travel from '../data/training-program-travel.json'
import {
  COMPLETE_SECONDS,
  estimateSessionSeconds,
  formatDurationEstimate,
  formatTimeTaken,
  LOG_SECONDS,
  SETUP_SECONDS,
} from './sessionDuration'
import { warmupSets } from './liftWarmup'

const exercise = (extra: Partial<Exercise> = {}): Exercise => ({
  id: 'e',
  name: 'Esercizio',
  description: '',
  equipment: 'bodyweight',
  type: 'reps',
  illustration: '',
  sets: 3,
  repsPerSet: 10,
  hangTime: 3,
  restBetweenReps: 0,
  restBetweenSets: 120,
  ...extra,
})

const bench = exercise({
  id: 'bench',
  name: 'Panca piana',
  equipment: 'barbell',
  track: 'bench',
  targetKg: 80,
  repsPerSet: 6,
  restBetweenSets: 210,
})

describe('estimateSessionSeconds', () => {
  it('counts hangs and rests, with no rest after the last rep or set', () => {
    const repeaters = exercise({ equipment: 'hangboard', type: 'repeaters', sets: 2, repsPerSet: 6, hangTime: 7, restBetweenReps: 3, restBetweenSets: 180 })
    // 2×6×7 hang + 2×5×3 rest between reps + 1×180 between sets
    expect(estimateSessionSeconds([repeaters])).toBe(SETUP_SECONDS + 84 + 30 + 180)
  })

  it('rests a jumpset as the runner does: 1′ to the partner, the set rest after the pair', () => {
    const pair = [exercise({ id: 'a', jumpset: 'js' }), exercise({ id: 'b', jumpset: 'js' })]
    // 6 sets of 10 × 3″, A→B 1′ three times, B→A 2′ twice
    expect(estimateSessionSeconds(pair)).toBe(2 * SETUP_SECONDS + 6 * 30 + 3 * 60 + 2 * 120)
  })

  it('rests before each exercise after the first, as long as its own set rest', () => {
    const one = exercise({ sets: 1 })
    const two = exercise({ sets: 1, restBetweenSets: 90 })
    expect(estimateSessionSeconds([one, two]) - 2 * estimateSessionSeconds([one])).toBe(COMPLETE_SECONDS + 90)
  })

  it('takes a moment to log each set of a lift', () => {
    const logged = exercise({ track: 'pushups' })
    expect(estimateSessionSeconds([logged]) - estimateSessionSeconds([exercise()])).toBe(3 * LOG_SECONDS)
  })

  it("adds the warm-up of a lift with kilos on the card, not one whose muscles an earlier lift warmed", () => {
    const ramp = warmupSets(bench, 80, 6)
    expect(ramp.length).toBe(3)
    const warmup = ramp.reduce((s, set) => s + set.reps * bench.hangTime + set.restAfter, 0)
    expect(estimateSessionSeconds([bench]) - estimateSessionSeconds([{ ...bench, targetKg: undefined }])).toBe(warmup)

    const dumbbellPress = { ...bench, id: 'db', name: 'Spinte con manubri', equipment: 'dumbbells' as const, track: 'db', targetKg: 24 }
    const after = estimateSessionSeconds([bench, dumbbellPress]) - estimateSessionSeconds([bench])
    const cold = estimateSessionSeconds([exercise({ sets: 1 }), dumbbellPress]) - estimateSessionSeconds([exercise({ sets: 1 })])
    expect(cold - after).toBeGreaterThan(0)
  })

  it('counts the dropset and rest-pause sets after the last set', () => {
    const plain = exercise({ track: 'curl' })
    const restPause = { ...plain, restPause: { miniSets: 2, restSeconds: 15 } }
    expect(estimateSessionSeconds([restPause]) - estimateSessionSeconds([plain])).toBe(2 * (15 + 30 + LOG_SECONDS))
  })
})

describe('formatDurationEstimate', () => {
  it('rounds to 5 minutes, the climber\'s way', () => {
    expect(formatDurationEstimate(0)).toBe('~5′')
    expect(formatDurationEstimate(44 * 60)).toBe('~45′')
    expect(formatDurationEstimate(62 * 60)).toBe('~1h')
    expect(formatDurationEstimate(71 * 60)).toBe('~1h 10′')
    expect(formatDurationEstimate(124 * 60)).toBe('~2h 05′')
  })
})

describe('the programs', () => {
  const programs = [chiurazzi, home, lead, girlfriend, hypertrophy, margherita, travel] as unknown as TrainingProgram[]

  it('write a duration only on a session with a guide: the app tells the others from their exercises', () => {
    for (const program of programs) {
      for (const week of program.weeks) {
        for (const day of week.days) {
          if (!day.guide?.length) expect(day.durationLabel, `${program.id} ${week.weekNumber} ${day.dayOfWeek}`).toBeUndefined()
        }
      }
    }
  })

  it('give the coach\'s sessions about the hour he said', () => {
    const minutes = (chiurazzi as unknown as TrainingProgram).weeks.flatMap((w) =>
      w.days.map((d) => estimateSessionSeconds(d.exercises) / 60),
    )
    expect(Math.min(...minutes)).toBeGreaterThan(45)
    expect(Math.max(...minutes)).toBeLessThan(75)
  })
})

describe('the lifts as you do them', () => {
  const raises = exercise({ id: 'raises', name: 'Alzate laterali', equipment: 'dumbbells', track: 'raises', kgStep: 2, repsPerSet: 12, restBetweenSets: 45 })

  it('warm up a lift with no kilos on the card from the kilos of last time', () => {
    expect(estimateSessionSeconds([raises])).toBe(estimateSessionSeconds([raises], { workKg: () => undefined }))
    const ramp = warmupSets(raises, 8, 12)
    expect(ramp).toHaveLength(1)
    expect(estimateSessionSeconds([raises], { workKg: () => 8 }) - estimateSessionSeconds([raises])).toBe(
      ramp[0].reps * 3 + ramp[0].restAfter,
    )
  })

  it('leave out a warm-up turned off, and use one changed by hand', () => {
    expect(estimateSessionSeconds([bench], { workKg: () => undefined, warmupOff: ['bench'] })).toBe(
      estimateSessionSeconds([{ ...bench, targetKg: undefined }]),
    )
    const saved = { bench: { workKg: 80, sets: [{ kg: 40, reps: 10 }] } }
    expect(estimateSessionSeconds([bench], { workKg: () => undefined, saved }) - estimateSessionSeconds([{ ...bench, targetKg: undefined }])).toBe(
      10 * 3 + 90,
    )
  })

  it('leave out a warm-up turned off whatever the kilos: last time\'s, the ones written, one changed by hand', () => {
    const cold = estimateSessionSeconds([{ ...bench, targetKg: undefined }])
    const raisesCold = estimateSessionSeconds([raises])
    // Kilos of last time (or written by hand in "Registra a mano")
    expect(estimateSessionSeconds([bench], { workKg: () => 85, warmupOff: ['bench'] })).toBe(cold)
    expect(estimateSessionSeconds([raises], { workKg: () => 8, warmupOff: ['raises'] })).toBe(raisesCold)
    // Off wins over a warm-up changed by hand
    const saved = { bench: { workKg: 80, sets: [{ kg: 40, reps: 10 }] } }
    expect(estimateSessionSeconds([bench], { workKg: () => 80, warmupOff: ['bench'], saved })).toBe(cold)
  })

  it('leave out only the lift turned off: the others keep their warm-up', () => {
    const squat = { ...bench, id: 'squat', name: 'Squat', track: 'squat', targetKg: 100, restBetweenSets: 180 }
    const ramp = (ex: Exercise, kg: number) =>
      warmupSets(ex, kg, ex.repsPerSet).reduce((s, set) => s + set.reps * ex.hangTime + set.restAfter, 0)
    const all = estimateSessionSeconds([bench, squat], { workKg: () => undefined })
    expect(all - estimateSessionSeconds([bench, squat], { workKg: () => undefined, warmupOff: ['bench'] })).toBe(ramp(bench, 80))
    expect(all - estimateSessionSeconds([bench, squat], { workKg: () => undefined, warmupOff: ['squat'] })).toBe(ramp(squat, 100))
    expect(estimateSessionSeconds([bench, squat], { workKg: () => undefined, warmupOff: ['bench', 'squat'] })).toBe(
      all - ramp(bench, 80) - ramp(squat, 100),
    )
  })
})

describe('formatTimeTaken', () => {
  it('says a time that went, to the minute', () => {
    expect(formatTimeTaken(20)).toBe('1′')
    expect(formatTimeTaken(48 * 60 + 20)).toBe('48′')
    expect(formatTimeTaken(60 * 60)).toBe('1h')
    expect(formatTimeTaken(72 * 60)).toBe('1h 12′')
  })
})
