import type { Exercise } from '../types'

/**
 * Jumpset: two exercises next to each other with the same `jumpset` key are
 * done one set each in turn, with a short rest in between (skippable) and the
 * set rest after the pair (A1, 1′, B1, rest, A2, 1′, B2, rest…). Only pairs count: a key on a lone exercise, or on three in a row,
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

/** Seconds of rest from the first exercise of a jumpset to the second: the coach's minute */
export const JUMPSET_REST = 60

export interface JumpsetStep {
  index: number
  /** Set number, 1-based */
  set: number
  /** Whether a rest comes first: none only when the exercise rests 0 seconds */
  rest: boolean
  /**
   * The rest's seconds when it isn't the set rest of the exercise just done:
   * the short one from the first exercise of the pair to the second
   */
  restSeconds?: number
}

/**
 * Where to go after a set: the partner's next set while it has some left,
 * else this exercise's next set, else null (the pair is over).
 *
 * `done` counts the sets done per exercise index, this one included; an
 * exercise skipped or finished early counts as all its sets done.
 */
export function getNextJumpsetStep(
  exercises: Pick<Exercise, 'jumpset' | 'sets' | 'restBetweenSets'>[],
  index: number,
  sets: (i: number) => number,
  done: Record<number, number>,
): JumpsetStep | null {
  const partner = getJumpsetPartner(exercises, index)
  if (partner != null && (done[partner] ?? 0) < sets(partner)) {
    const step = { index: partner, set: (done[partner] ?? 0) + 1 }
    if (partner < index) return { ...step, rest: true }
    // A to B: the short rest, never longer than the exercise's own set rest
    const restSeconds = Math.min(JUMPSET_REST, exercises[index]?.restBetweenSets ?? 0)
    return restSeconds > 0 ? { ...step, rest: true, restSeconds } : { ...step, rest: false }
  }
  if ((done[index] ?? 0) < sets(index)) {
    return { index, set: (done[index] ?? 0) + 1, rest: true }
  }
  return null
}

/** A rest the climber's way: "1′", "3′30″", "45″" */
function restText(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m === 0) return `${s}″`
  return s === 0 ? `${m}′` : `${m}′${s}″`
}

/**
 * The rests of a jumpset as the runner keeps them, from the first exercise
 * to the second and after the pair: "1′ di recupero tra i due esercizi e 2′
 * dopo la coppia"
 */
export function jumpsetRestText(
  first: Pick<Exercise, 'restBetweenSets'>,
  second: Pick<Exercise, 'restBetweenSets'>,
): string {
  const between = Math.min(JUMPSET_REST, first.restBetweenSets)
  const after = second.restBetweenSets
  return [
    between > 0 ? `${restText(between)} di recupero tra i due esercizi` : 'nessun recupero tra i due esercizi',
    after > 0 ? `${restText(after)} dopo la coppia` : 'nessuno dopo la coppia',
  ].join(' e ')
}

/**
 * The line over a session's exercises about its jumpsets, null with none:
 * the rests when every pair keeps the same, else where to read them
 */
export function jumpsetDayNote(exercises: Pick<Exercise, 'jumpset' | 'restBetweenSets'>[]): string | null {
  const rests = new Set<string>()
  exercises.forEach((ex, i) => {
    const partner = getJumpsetPartner(exercises, i)
    if (partner != null && partner > i) rests.add(jumpsetRestText(ex, exercises[partner]))
  })
  if (rests.size === 0) return null
  const lead = 'I jumpset sono uniti: una serie di ciascuno a turno'
  return rests.size === 1 ? `${lead}, con ${[...rests][0]}.` : `${lead}; i recuperi di ogni coppia sono nella sua anteprima.`
}

/** First and last index of the exercise's block: its jumpset pair, or itself alone */
export function getBlock(exercises: Pick<Exercise, 'jumpset'>[], index: number): [number, number] {
  const partner = getJumpsetPartner(exercises, index)
  return partner == null ? [index, index] : [Math.min(index, partner), Math.max(index, partner)]
}

/**
 * The session with the exercise moved one place up (−1) or down (+1). A
 * jumpset moves as a whole pair and an exercise steps over a pair, never
 * into it: pairs go by position, so splitting one would quietly turn it into
 * two exercises with a full rest each.
 */
export function moveBlock<T extends Pick<Exercise, 'jumpset'>>(exercises: T[], index: number, direction: -1 | 1): T[] {
  const [start, end] = getBlock(exercises, index)
  if (direction === -1) {
    if (start === 0) return exercises
    const [before] = getBlock(exercises, start - 1)
    return [
      ...exercises.slice(0, before),
      ...exercises.slice(start, end + 1),
      ...exercises.slice(before, start),
      ...exercises.slice(end + 1),
    ]
  }
  if (end === exercises.length - 1) return exercises
  const [, after] = getBlock(exercises, end + 1)
  return [
    ...exercises.slice(0, start),
    ...exercises.slice(end + 1, after + 1),
    ...exercises.slice(start, end + 1),
    ...exercises.slice(after + 1),
  ]
}
