import { useMemo } from 'react'
import { useWorkoutStore } from '../store/useWorkoutStore'
import { isPtProgram, useSettingsStore } from '../store/useSettingsStore'
import type { CompletedWorkout } from '../types'

/**
 * A session of the gym app: of a coach's program, or, saved before 1.28.0
 * with no program, a `weights` day (only the coach's cards have them)
 */
export function isGymWorkout(workout: CompletedWorkout): boolean {
  return workout.programId ? isPtProgram(workout.programId) : workout.dayType === 'weights'
}

/** The sessions an app counts and lists: in PT mode the gym's only, every one otherwise */
export function modeWorkouts(workouts: CompletedWorkout[], ptMode: boolean): CompletedWorkout[] {
  return ptMode ? workouts.filter(isGymWorkout) : workouts
}

/**
 * The saved sessions of the app in its mode. PT mode is the gym app: its
 * totals, streak, calendar and history leave the climbing sessions out (they
 * stay saved, for the climbing app).
 */
export function useModeWorkouts(): CompletedWorkout[] {
  const workouts = useWorkoutStore((s) => s.completedWorkouts)
  const ptMode = useSettingsStore((s) => s.ptMode)
  return useMemo(() => modeWorkouts(workouts, ptMode), [workouts, ptMode])
}
