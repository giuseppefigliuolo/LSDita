import type { Exercise, LoggedSet } from '../types'
import { clampKg, DEFAULT_KG_STEP } from './setLog'

/** Seconds to change the weight before a drop when the program doesn't say */
export const DEFAULT_DROP_REST = 10
/** Drop when the program gives neither a percentage nor kilos */
export const DEFAULT_DROP_PERCENT = 20

/**
 * What comes after a set: drops (dropset) or mini-sets (rest-pause), how many
 * and the short rest before each. Null when the set is a plain one: the
 * extras follow the last set only, unless the program says every set.
 */
export interface ExtraPlan {
  kind: 'drop' | 'mini'
  count: number
  restSeconds: number
}

export function extraPlan(
  exercise: Pick<Exercise, 'dropset' | 'restPause'>,
  setNumber: number,
  totalSets: number,
): ExtraPlan | null {
  const isLast = setNumber >= totalSets
  const { dropset, restPause } = exercise
  if (dropset && dropset.drops > 0 && (isLast || dropset.everySet)) {
    return { kind: 'drop', count: Math.round(dropset.drops), restSeconds: dropset.restSeconds ?? DEFAULT_DROP_REST }
  }
  if (restPause && restPause.miniSets > 0 && (isLast || restPause.everySet)) {
    return { kind: 'mini', count: Math.round(restPause.miniSets), restSeconds: restPause.restSeconds }
  }
  return null
}

/** Kilos rounded to the nearest −/+ step of the set log, never below 0 */
function toStep(kg: number, step: number): number {
  return clampKg(Math.max(0, Math.round(kg / step) * step))
}

/**
 * The set the log starts from for the next drop or mini-set, given the set
 * just done (`previous`: the main set, or the drop before) and the main set.
 * A drop is lighter by the program's kilos or percentage (rounded to the
 * step), for as many reps as the main set; a mini-set keeps the weight, for
 * the program's reps or a third of the main set's.
 */
export function suggestExtra(
  exercise: Pick<Exercise, 'dropset' | 'restPause' | 'kgStep'>,
  kind: ExtraPlan['kind'],
  previous: LoggedSet,
  main: LoggedSet,
): LoggedSet {
  if (kind === 'mini') {
    const reps = exercise.restPause?.reps ?? Math.max(1, Math.round(main.reps / 3))
    return { kg: previous.kg, reps }
  }
  const step = exercise.kgStep ?? DEFAULT_KG_STEP
  const { kg, percent } = exercise.dropset ?? {}
  const lighter =
    kg != null ? previous.kg - kg : previous.kg * (1 - (percent ?? DEFAULT_DROP_PERCENT) / 100)
  return { kg: toStep(lighter, step), reps: main.reps }
}

/** "Drop 1 di 2", "Mini-serie 2 di 3" */
export function extraLabel(kind: ExtraPlan['kind'], index: number, count: number): string {
  return `${kind === 'drop' ? 'Drop' : 'Mini-serie'} ${index} di ${count}`
}

/** "dropset 2 × −20%", "rest-pause 3 × 15″": the extras in a few words, for the plan */
export function describeExtras(exercise: Pick<Exercise, 'dropset' | 'restPause'>): string | null {
  const { dropset, restPause } = exercise
  const where = (every?: boolean) => (every ? ' a ogni serie' : ' sull\'ultima serie')
  if (dropset && dropset.drops > 0) {
    const by = dropset.kg != null ? `−${String(dropset.kg).replace('.', ',')} kg` : `−${dropset.percent ?? DEFAULT_DROP_PERCENT}%`
    return `Dropset ${dropset.drops} × ${by}${where(dropset.everySet)}`
  }
  if (restPause && restPause.miniSets > 0) {
    return `Rest-pause ${restPause.miniSets} × ${restPause.restSeconds}″${where(restPause.everySet)}`
  }
  return null
}
