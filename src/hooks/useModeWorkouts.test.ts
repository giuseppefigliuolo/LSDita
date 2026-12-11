import { describe, expect, it } from 'vitest'
import type { CompletedWorkout, SetLogEntry } from '../types'
import { isGymWorkout, modeSetLog, modeWorkouts } from './useModeWorkouts'

const workout = (id: string, extra: Partial<CompletedWorkout>): CompletedWorkout => ({
  id,
  date: '2026-12-09',
  weekNumber: 1,
  dayType: 'finger_strength',
  dayTitle: '',
  completedAt: '2026-12-09T18:00:00.000Z',
  durationSeconds: 3600,
  exercisesCompleted: 5,
  exercisesTotal: 5,
  skippedExercises: [],
  ...extra,
})

describe('the sessions of each app', () => {
  const gym = workout('1-a-2026-12-09-1', { programId: 'chiurazzi_ottobre', dayType: 'weights' })
  const oldGym = workout('1-b-2026-12-07-1', { dayType: 'weights' })
  const climbing = workout('9-monday-2026-12-07-1', { programId: 'lead_autumn_2026', dayType: 'lead' })
  const oldClimbing = workout('3-tuesday-2026-11-03', { dayType: 'finger_strength' })
  const all = [gym, oldGym, climbing, oldClimbing]

  it("tells the gym's sessions by their program, or by the weights day before programs were saved", () => {
    expect(all.map(isGymWorkout)).toEqual([true, true, false, false])
  })

  it('leaves the climbing out of PT mode, and nothing out of the climbing app', () => {
    expect(modeWorkouts(all, true)).toEqual([gym, oldGym])
    expect(modeWorkouts(all, false)).toEqual(all)
  })
})

describe('the set log of each app', () => {
  const entry = (track: string, programId: SetLogEntry['programId']): SetLogEntry => ({
    id: `${track}:1`,
    track,
    exerciseName: track,
    programId,
    weekNumber: 1,
    date: '2026-12-09',
    runId: '1',
    sets: [{ kg: 10, reps: 5 }],
  })
  const bench = entry('gc-panca', 'chiurazzi_ottobre')
  const pullups = entry('lead_autumn_2026-trazioni-zavorrate', 'lead_autumn_2026')
  const curl = entry('home-hammer-curl-manubri', 'home')

  it("keeps the gym's lifts in PT mode and the climbing programs' ones outside it", () => {
    expect(modeSetLog([bench, pullups, curl], true)).toEqual([bench])
    expect(modeSetLog([bench, pullups, curl], false)).toEqual([pullups, curl])
  })
})
