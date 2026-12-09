import { describe, expect, it } from 'vitest'
import type { CompletedWorkout, Exercise } from '../types'
import { daysAgoLabel, findLastTime, recordExercise } from './lastTime'

const exercise: Exercise = {
  id: 'la-w2-max-hang',
  name: 'Sospensioni massime 20 mm',
  description: '',
  equipment: 'hangboard',
  type: 'timed_hang',
  illustration: 'dead_hang',
  sets: 5,
  repsPerSet: 1,
  hangTime: 7,
  restBetweenReps: 0,
  restBetweenSets: 120,
  load: { test: 'cr_half_crimp', percent: 85 },
  resolvedLoad: { testLabel: 'CR', percent: 85, reference: 72, total: 61, offload: 7 },
  weight: '61 kg tot · togli 7 kg',
}

const session = (extra: Partial<CompletedWorkout>): CompletedWorkout => ({
  id: 's1',
  date: '2026-12-05',
  weekNumber: 9,
  dayType: 'finger_strength',
  dayTitle: 'Forza',
  completedAt: '2026-12-05T18:00:00.000Z',
  durationSeconds: 1800,
  exercisesCompleted: 1,
  exercisesTotal: 1,
  skippedExercises: [],
  ...extra,
})

const today = new Date(2026, 11, 8, 10)

describe('recordExercise', () => {
  it('keeps the CR kilos, not the words', () => {
    expect(recordExercise(exercise, 4, 5)).toEqual({
      exerciseId: 'la-w2-max-hang',
      name: 'Sospensioni massime 20 mm',
      setsDone: 4,
      setsPlanned: 5,
      load: { total: 61, offload: 7 },
    })
  })

  it('keeps a free-text weight as written', () => {
    const plain = { ...exercise, load: undefined, resolvedLoad: undefined, weight: '8 kg' }
    expect(recordExercise(plain, 3, 3)).toMatchObject({ weight: '8 kg' })
    expect(recordExercise(plain, 3, 3)).not.toHaveProperty('load')
  })

  it('keeps no load when the CR is missing or there is no weight', () => {
    const missing = { ...exercise, resolvedLoad: { ...exercise.resolvedLoad!, total: null, offload: null } }
    expect(recordExercise(missing, 5, 5)).not.toHaveProperty('load')
    const bodyweight = { ...exercise, load: undefined, resolvedLoad: undefined, weight: 'corpo libero' }
    expect(Object.keys(recordExercise(bodyweight, 5, 5))).toEqual(['exerciseId', 'name', 'setsDone', 'setsPlanned'])
  })
})

describe('daysAgoLabel', () => {
  it('counts calendar days', () => {
    expect(daysAgoLabel('2026-12-08', today)).toBe('oggi')
    expect(daysAgoLabel('2026-12-07', today)).toBe('ieri')
    expect(daysAgoLabel('2026-12-05', today)).toBe('3 giorni fa')
  })
})

describe('findLastTime', () => {
  const done = recordExercise(exercise, 4, 5)

  it('has nothing to say without history, or for sessions saved before 1.22.0', () => {
    expect(findLastTime([], [], exercise, today)).toBeNull()
    expect(findLastTime([session({})], [], exercise, today)).toBeNull()
  })

  it('words the latest session with the exercise: when, load, sets, feeling', () => {
    const older = session({ id: 'old', date: '2026-11-28', completedAt: '2026-11-28T18:00:00.000Z', exercises: [{ ...done, setsDone: 5 }], feeling: 2 })
    const latest = session({ exercises: [done], feeling: 3 })
    expect(findLastTime([latest, older], [], exercise, today)).toEqual({
      when: '3 giorni fa',
      load: 'togli 7 kg',
      sets: '4/5 serie',
      feeling: { emoji: '💪', label: 'Bene' },
    })
  })

  it('finds the same exercise under another week\'s id, and the feeling on an old note', () => {
    const renamed = { ...done, exerciseId: 'la-w1-max-hang', load: { total: 70, offload: -3 } }
    const last = findLastTime(
      [session({ exercises: [renamed] })],
      [{ id: 'note-s1', workoutId: 's1', date: '2026-12-05', text: 'ok', feeling: 5 }],
      exercise,
      today,
    )
    expect(last).toMatchObject({ load: 'zavorra +3 kg', feeling: { label: 'Top' } })
  })

  it('leaves out what it doesn\'t know', () => {
    const plain = { ...done, load: undefined }
    expect(findLastTime([session({ exercises: [plain], partial: true })], [], exercise, today)).toEqual({
      when: '3 giorni fa',
      load: undefined,
      sets: '4/5 serie',
      feeling: undefined,
    })
  })
})
