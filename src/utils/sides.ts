import type { Exercise, Limb, WorkoutPhase } from '../types'

export type Side = 'left' | 'right'

export const SIDE_LABEL: Record<Side, string> = { left: 'Sinistra', right: 'Destra' }

/** Side worked at a set and rep (both 1-based), or null for a two-sided exercise. */
export function getSideAt(exercise: Pick<Exercise, 'side'>, set: number, rep: number): Side | null {
  switch (exercise.side) {
    case 'left':
    case 'right':
      return exercise.side
    case 'alternate_sets':
      return set % 2 === 1 ? 'left' : 'right'
    case 'alternate_reps':
      return rep % 2 === 1 ? 'left' : 'right'
    default:
      return null
  }
}

/**
 * Side the runner should show: the one working now, or during a rest the one
 * coming next, so you can switch while the rest runs.
 */
export function getRunnerSide(
  exercise: Pick<Exercise, 'side'>,
  phase: WorkoutPhase,
  set: number,
  rep: number
): Side | null {
  switch (phase) {
    case 'countdown':
    case 'hanging':
      return getSideAt(exercise, set, rep)
    case 'resting':
      return getSideAt(exercise, set, rep + 1)
    case 'set_rest':
      return getSideAt(exercise, set + 1, 1)
    default:
      return null
  }
}

type GoCueExercise = Pick<Exercise, 'side'> & Partial<Pick<Exercise, 'sets' | 'repsPerSet'>>

/**
 * Spoken when the work starts. Names the side on one-sided exercises
 * ("Sinistra, vai!") and the last effort:
 * - first rep of the last set: "Ultima serie, vai!"
 * - last rep of a multi-rep set: "Ultima ripetizione, vai!"
 * - last rep of the last set (several sets and reps): "Ultima, vai!"
 * A single set of a single rep has nothing to count down: "Vai!".
 */
export function getGoCue(exercise: GoCueExercise, set: number, rep: number): string {
  const side = getSideAt(exercise, set, rep)
  const sets = exercise.sets ?? 1
  const reps = exercise.repsPerSet ?? 1
  const lastSet = sets > 1 && set >= sets
  const lastRep = reps > 1 && rep >= reps

  let cue = 'vai!'
  if (lastSet && lastRep) cue = 'ultima, vai!'
  else if (lastSet && rep === 1) cue = 'ultima serie, vai!'
  else if (lastRep) cue = 'ultima ripetizione, vai!'

  const text = side ? `${SIDE_LABEL[side]}, ${cue}` : cue
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * Spoken when a rest between sets runs out and the next set starts right
 * away: "Serie 3. Vai!", or just "Ultima serie, vai!" on the last one.
 */
export function getSetStartCue(exercise: GoCueExercise, set: number): string {
  const go = getGoCue(exercise, set, 1)
  return go.startsWith('Ultima') ? go : `Serie ${set}. ${go}`
}

/** Spoken at the rest between reps: names the switch when the next rep changes side. */
export function getRepRestCue(exercise: Pick<Exercise, 'side' | 'limb'>, set: number, rep: number): string {
  const now = getSideAt(exercise, set, rep)
  const next = getSideAt(exercise, set, rep + 1)
  if (!now || !next || now === next) return 'Riposa'
  return exercise.limb === 'foot' ? 'Cambia gamba' : 'Cambia mano'
}

export function getLimb(exercise: Pick<Exercise, 'limb'>): Limb {
  return exercise.limb ?? 'hand'
}
