import type { Exercise } from '../types'

/**
 * Jumpset: two exercises next to each other with the same `jumpset` key are
 * done one set each in turn with no rest in between, then one rest for the
 * pair (A1 → B1, rest, A2 → B2, rest…). Only pairs count: a key on a lone exercise, or on three in a row,
 * pairs each exercise with one neighbour at most (the one before wins).
 */
export function getJumpsetPartner(
  exercises: Pick<Exercise, 'jumpset'>[],
  index: number,
): number | null {
  const key = exercises[index]?.jumpset
  if (!key) return null
  // The previous one, unless it is already paired with the one before it
  if (exercises[index - 1]?.jumpset === key && getPairStart(exercises, index - 1) === index - 1) {
    return index - 1
  }
  if (exercises[index + 1]?.jumpset === key) return index + 1
  return null
}

/** Whether the exercise opens a pair (is paired with the next one) */
function getPairStart(exercises: Pick<Exercise, 'jumpset'>[], index: number): number | null {
  const key = exercises[index]?.jumpset
  if (!key || exercises[index + 1]?.jumpset !== key) return null
  // Walk back over the run of equal keys: pairs start at even offsets
  let start = index
  while (start > 0 && exercises[start - 1]?.jumpset === key) start--
  return (index - start) % 2 === 0 ? index : null
}

/** First exercise index after the jumpset (or the lone exercise) at `index` */
export function getIndexAfter(exercises: Pick<Exercise, 'jumpset'>[], index: number): number {
  const partner = getJumpsetPartner(exercises, index)
  return Math.max(index, partner ?? index) + 1
}

export interface JumpsetStep {
  index: number
  /** Set number, 1-based */
  set: number
  /**
   * Whether a rest comes first: not from the first exercise of the pair to
   * the second (that's the jumpset), yes otherwise
   */
  rest: boolean
}

/**
 * Where to go after a set: the partner's next set while it has some left,
 * else this exercise's next set, else null (the pair is over).
 *
 * `done` counts the sets done per exercise index, this one included; an
 * exercise skipped or finished early counts as all its sets done.
 */
export function getNextJumpsetStep(
  exercises: Pick<Exercise, 'jumpset' | 'sets'>[],
  index: number,
  sets: (i: number) => number,
  done: Record<number, number>,
): JumpsetStep | null {
  const partner = getJumpsetPartner(exercises, index)
  if (partner != null && (done[partner] ?? 0) < sets(partner)) {
    return { index: partner, set: (done[partner] ?? 0) + 1, rest: partner < index }
  }
  if ((done[index] ?? 0) < sets(index)) {
    return { index, set: (done[index] ?? 0) + 1, rest: true }
  }
  return null
}
