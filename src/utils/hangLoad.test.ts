import { describe, expect, it } from 'vitest'
import type { CompletedWorkout, Exercise, ResolvedLoad } from '../types'
import {
  adjustResolvedLoad,
  canAdjustLoad,
  DEFAULT_HANG_STEP,
  describeAdjust,
  hangChange,
  hangHistories,
  hangStepFor,
  roundAdjust,
  withLoadAdjust,
} from './hangLoad'
import { recordExercise } from './lastTime'
import { getLoadTag } from './loadTag'

const card: ResolvedLoad = { testLabel: 'CR mano aperta 20 mm', percent: 92, reference: 74, total: 68, offload: -1 }
const trave: Exercise = {
  id: 'la-s1-trave-oh',
  name: 'Trave mano aperta 20 mm',
  description: '',
  equipment: 'hangboard',
  type: 'timed_hang',
  illustration: 'max-hang-open',
  sets: 3,
  repsPerSet: 1,
  hangTime: 10,
  restBetweenReps: 0,
  restBetweenSets: 120,
  load: { test: 'cr_open_hand', percent: 92 },
  resolvedLoad: card,
  weight: '68 kg tot · zavorra +1 kg',
}

describe('the hangboard load moved in the session', () => {
  it('adds to the total and takes from the offload, remembering the move', () => {
    expect(adjustResolvedLoad(card, 2)).toEqual({ ...card, total: 70, offload: -3, adjust: 2 })
    expect(adjustResolvedLoad(card, -1)).toMatchObject({ total: 67, offload: 0, adjust: -1 })
    expect(adjustResolvedLoad(card, 0)).toBe(card)
  })

  it('moves only a CR load with the CR entered', () => {
    expect(canAdjustLoad(trave)).toBe(true)
    expect(canAdjustLoad({ ...trave, resolvedLoad: { ...card, total: null, offload: null } })).toBe(false)
    expect(canAdjustLoad({ ...trave, load: undefined })).toBe(false)
  })

  it('rewrites the text and the load tag, naming the card', () => {
    const moved = withLoadAdjust(trave, 2)
    expect(moved.weight).toBe('70 kg tot · zavorra +3 kg')
    expect(getLoadTag(moved)).toMatchObject({ kind: 'ballast', value: '+3 kg', detail: ['70 kg tot', 'scheda 68'] })
    expect(withLoadAdjust(trave, 0)).toBe(trave)
    expect(describeAdjust(2)).toBe('+2 kg sulla scheda')
    expect(describeAdjust(-1)).toBe('−1 kg sulla scheda')
  })

  it('shows the 1,25 kg plates as they are, never rounded to 1,3', () => {
    const moved = withLoadAdjust(trave, roundAdjust(1.25 + 2.5))
    expect(moved.weight).toBe('71,75 kg tot · zavorra +4,75 kg')
    expect(getLoadTag(moved)).toMatchObject({ value: '+4,75 kg', detail: ['71,75 kg tot', 'scheda 68'] })
    expect(describeAdjust(-1.25)).toBe('−1,25 kg sulla scheda')
    expect(roundAdjust(0.1 + 0.2)).toBe(0.3)
  })

  it('saves the load as hung, with the card one when moved', () => {
    expect(recordExercise(withLoadAdjust(trave, -1), 3, 3).load).toEqual({ total: 67, offload: 0, planned: 68 })
    expect(recordExercise(trave, 3, 3).load).toEqual({ total: 68, offload: -1 })
  })
})

const session = (id: string, date: string, total: number, planned?: number): CompletedWorkout => ({
  id,
  date,
  weekNumber: 1,
  dayType: 'finger_strength',
  dayTitle: 'Forza',
  completedAt: `${date}T12:00:00.000Z`,
  durationSeconds: 1800,
  exercisesCompleted: 1,
  exercisesTotal: 1,
  skippedExercises: [],
  exercises: [
    {
      exerciseId: 'x',
      name: 'Trave mano aperta 20 mm',
      setsDone: 3,
      setsPlanned: 3,
      load: { total, offload: 67 - total, ...(planned != null ? { planned } : {}) },
    },
    { exerciseId: 'y', name: 'Hammer curl', setsDone: 3, setsPlanned: 3, weight: 'manubri medi' },
  ],
})

describe('the step per grip', () => {
  it('is the one picked for the grip, else 1 kg', () => {
    const steps = { 'Trave mano aperta 20 mm': 1.25, 'Vecchia presa': 3 }
    expect(hangStepFor(steps, 'Trave mano aperta 20 mm')).toBe(1.25)
    expect(hangStepFor(steps, 'Trave semi-arcuata 20 mm')).toBe(DEFAULT_HANG_STEP)
    expect(hangStepFor(steps, 'Vecchia presa')).toBe(1)
    expect(hangStepFor(undefined, 'x')).toBe(1)
  })
})

describe('Progressi → Trave', () => {
  it('lists each hangboard exercise oldest session first, with the change from the one before', () => {
    const [h] = hangHistories([session('b', '2026-11-30', 68, 69), session('a', '2026-11-23', 67)])
    expect(h.name).toBe('Trave mano aperta 20 mm')
    expect(h.sessions.map((s) => s.total)).toEqual([67, 68])
    expect(h.sessions[1].planned).toBe(69)
    expect(hangChange(h.sessions)).toEqual({ label: '+1 kg', tone: 'up' })
    expect(hangChange(h.sessions.slice(0, 1))).toBeNull()
  })

  it('leaves out exercises with no CR load and sessions from before 1.22', () => {
    expect(hangHistories([{ ...session('a', '2026-11-23', 67), exercises: undefined }])).toEqual([])
  })
})
