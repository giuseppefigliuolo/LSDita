import type { Exercise } from '../types'
import { kgText } from './plates'

/**
 * What the kilos of a lift are, in two or three words beside them:
 * "zavorra" on pull-ups (with kilos; "corpo libero" without), "per
 * manubrio" on dumbbells ("un manubrio" when the card says one), "zaino"
 * when the card loads a backpack. Nothing when the kilos say it all.
 */
export function weightQualifier(
  exercise: Partial<Pick<Exercise, 'equipment' | 'weight'>>,
  kg: number,
): string | undefined {
  if (exercise.equipment === 'pull_up_bar') return kg > 0 ? 'zavorra' : 'corpo libero'
  const card = exercise.weight?.toLowerCase() ?? ''
  if (exercise.equipment === 'dumbbells') return /\bun manubrio\b/.test(card) ? 'un manubrio' : 'per manubrio'
  if (/\bzaino\b/.test(card)) return 'zaino'
  return undefined
}

/**
 * The kilos as the weight pill and the "Dopo" card write them: "24", "+15"
 * of ballast on pull-ups; null when there are none to show (a lift never
 * weighed, push-ups with no backpack), never "0 kg". Pull-ups at bodyweight
 * keep their "0": the qualifier says "corpo libero".
 */
export function shownKg(exercise: Partial<Pick<Exercise, 'equipment'>>, kg: number): string | null {
  if (exercise.equipment === 'pull_up_bar') return kg > 0 ? `+${kgText(kg)}` : null
  return kg > 0 ? kgText(kg) : null
}

/** What comes after a rest, for its "Dopo" card */
export interface NextUp {
  /** The exercise's name */
  name: string
  /** "Serie 3 di 3", "Riscaldamento 2 di 2", "Drop 1 di 2" */
  step: string
  /** "24", "+15": kilos, with "kg" after them; none when there are none */
  kg?: string | null
  /** "10", "10–12" */
  reps?: string
  /** "per manubrio", "zavorra", "corpo libero" */
  qualifier?: string
}

/** The "Dopo" card of a set of a lift: its kilos and reps, and what they are */
export function nextUpLift(
  exercise: Pick<Exercise, 'name'> & Partial<Pick<Exercise, 'equipment' | 'weight'>>,
  step: string,
  kg: number | null,
  reps: number | string | null,
): NextUp {
  return {
    name: exercise.name,
    step,
    kg: kg == null ? null : shownKg(exercise, kg),
    reps: reps == null ? undefined : String(reps),
    qualifier: kg == null ? undefined : weightQualifier(exercise, kg),
  }
}
