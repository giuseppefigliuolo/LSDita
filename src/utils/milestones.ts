import type { CompletedWorkout } from '../types'

/** The session counts the app celebrates */
export const SESSION_MILESTONES = [50, 100, 200] as const

/** Finished sessions (any program, the gym's too): an interrupted run doesn't count */
export function countSessions(workouts: readonly CompletedWorkout[]): number {
  return workouts.filter((w) => !w.partial).length
}

/**
 * The milestone the run `runId` has just reached, or null: it is saved as
 * finished, and with it the finished sessions come to exactly 50, 100 or 200.
 * Undefined while the run isn't saved as finished yet (nothing to decide).
 */
export function reachedMilestone(workouts: readonly CompletedWorkout[], runId: string): number | null | undefined {
  if (!workouts.some((w) => w.id === runId && !w.partial)) return undefined
  const count = countSessions(workouts)
  return SESSION_MILESTONES.find((m) => m === count) ?? null
}
