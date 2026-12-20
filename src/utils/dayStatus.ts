import type { CompletedWorkout, TrainingDay } from '../types'

export type DayStatus = 'done' | 'partial' | 'todo'

type DayKey = Pick<TrainingDay, 'dayOfWeek' | 'type'>

/**
 * Whether a saved session is a run of this day of the program.
 *
 * A day is identified by its week and its `dayOfWeek` key: run ids are
 * `${week}-${dayOfWeek}-${date}` (marked done by hand) or
 * `${week}-${dayOfWeek}-${date}-${startedAt}` (run with the timer). The key
 * is unique within a week in every program, and routes, edited days and
 * resumable sessions all go by it, so no two days of a week can share it.
 * The id is matched up to its date, so a key that starts like another
 * ("casa" / "casa-a") can't be mistaken for it.
 *
 * The title is not part of the rule: it can be edited, and a renamed day
 * must stay done. The day type is: the edit form can't change it, and it
 * keeps a session of another program on the same weekday (records don't
 * store their program) from ticking off a different kind of day.
 */
export function isRunOfDay(workout: CompletedWorkout, weekNumber: number, day: DayKey): boolean {
  if (workout.weekNumber !== weekNumber || workout.dayType !== day.type) return false
  const base = `${weekNumber}-${day.dayOfWeek}-${workout.date}`
  return workout.id === base || workout.id.startsWith(`${base}-`)
}

/** Every saved run of the day in that week, finished or interrupted, any date */
export function getDayRuns(
  workouts: CompletedWorkout[],
  weekNumber: number,
  day: DayKey,
): CompletedWorkout[] {
  return workouts.filter((w) => isRunOfDay(w, weekNumber, day))
}

/**
 * done: a finished run (for a `daily` day, a finished run today); partial:
 * only interrupted runs; todo: none.
 */
export function getDayStatus(
  workouts: CompletedWorkout[],
  weekNumber: number,
  day: DayKey & Pick<TrainingDay, 'daily'>,
  today: string,
): DayStatus {
  const runs = getDayRuns(workouts, weekNumber, day).filter((w) => !day.daily || w.date === today)
  if (runs.some((w) => !w.partial)) return 'done'
  return runs.length > 0 ? 'partial' : 'todo'
}

/**
 * The latest run of the day's session (its key, in any week of the program)
 * done to the end with the timer, to set its time beside the estimate: not
 * an interrupted one, nor one with an exercise skipped, nor one written or
 * corrected by hand (its time is an estimate, or none)
 */
export function lastFullRun(
  workouts: readonly CompletedWorkout[],
  day: DayKey,
  programId: string,
): CompletedWorkout | undefined {
  return workouts
    .filter(
      (w) =>
        w.programId === programId &&
        w.dayType === day.type &&
        w.id.startsWith(`${w.weekNumber}-${day.dayOfWeek}-${w.date}-`) &&
        w.durationSeconds > 0 &&
        !w.manual &&
        !w.partial &&
        w.skippedExercises.length === 0,
    )
    .reduce<CompletedWorkout | undefined>((latest, w) => (!latest || w.completedAt > latest.completedAt ? w : latest), undefined)
}
