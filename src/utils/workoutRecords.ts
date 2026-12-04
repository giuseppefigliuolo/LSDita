import type { CompletedWorkout, WorkoutNote } from '../types'
import type { Feeling } from './feelings'

/**
 * What "Salva" on the workout complete screen stores: the session with its
 * feeling, always, and a note only when one was written (it keeps the feeling
 * too, as older versions read it from there).
 */
export function finishWorkoutRecords(
  workout: CompletedWorkout,
  noteText: string,
  feeling: Feeling,
): { workout: CompletedWorkout; note: WorkoutNote | null } {
  const note: WorkoutNote | null = noteText.trim()
    ? {
        id: `note-${workout.id}`,
        workoutId: workout.id,
        date: workout.date,
        text: noteText,
        feeling,
      }
    : null
  return { workout: { ...workout, feeling }, note }
}
