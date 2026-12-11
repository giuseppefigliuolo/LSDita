import type { CompletedExercise, CompletedWorkout, Exercise, WorkoutNote } from '../types'
import { describeOffload } from './benchmarks'
import { calendarDaysBetween, parseLocalDate } from './dateUtils'
import { feelingOf, getWorkoutFeeling } from './feelings'
import { getLoadTag } from './loadTag'

/**
 * What a session keeps of an exercise done to the end: the sets done against
 * the planned ones, and the load it was done with (the CR kilos, or the
 * program's free-text weight).
 */
export function recordExercise(exercise: Exercise, setsDone: number, setsPlanned: number): CompletedExercise {
  const record: CompletedExercise = { exerciseId: exercise.id, name: exercise.name, setsDone, setsPlanned }
  const tag = getLoadTag(exercise)
  const r = exercise.resolvedLoad
  if (tag?.kind === 'free') record.weight = tag.value
  else if (tag && tag.kind !== 'missing' && r?.total != null && r.offload != null) {
    record.load = { total: r.total, offload: r.offload }
    if (r.adjust) record.load.planned = r.total - r.adjust
  }
  return record
}

/** "oggi", "ieri", "3 giorni fa" */
export function daysAgoLabel(iso: string, today: Date = new Date()): string {
  const days = calendarDaysBetween(parseLocalDate(iso), today)
  if (days <= 0) return 'oggi'
  return days === 1 ? 'ieri' : `${days} giorni fa`
}

/** The "L'ultima volta" line, already worded */
export interface LastTime {
  when: string
  /** "togli 8 kg", "zavorra +3 kg", "peso corporeo" or the free-text weight */
  load?: string
  /** "4/5 serie" */
  sets: string
  feeling?: { emoji: string; label: string }
}

/**
 * The last time the exercise was done to the end, in any session (an
 * interrupted one too). Matched by id, or by name for programs that give the
 * same exercise a new id every week. null with no history.
 */
export function findLastTime(
  workouts: CompletedWorkout[],
  notes: WorkoutNote[],
  exercise: Pick<Exercise, 'id' | 'name'>,
  today: Date = new Date(),
): LastTime | null {
  let found: { workout: CompletedWorkout; done: CompletedExercise } | null = null
  for (const workout of workouts) {
    if (found && workout.completedAt <= found.workout.completedAt) continue
    // A backup edited by hand could hold anything here
    if (!Array.isArray(workout.exercises)) continue
    const done = workout.exercises.findLast((e) => e.exerciseId === exercise.id || e.name === exercise.name)
    if (done) found = { workout, done }
  }
  if (!found) return null

  const { workout, done } = found
  const feeling = feelingOf(getWorkoutFeeling(workout, notes.find((n) => n.workoutId === workout.id)))
  return {
    when: daysAgoLabel(workout.date, today),
    load: done.load ? describeOffload(done.load.offload) : done.weight,
    sets: `${done.setsDone}/${done.setsPlanned} serie`,
    feeling: feeling && { emoji: feeling.emoji, label: feeling.label },
  }
}
