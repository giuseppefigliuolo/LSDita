import type { Exercise } from '../types'
import { getBlock, getNextJumpsetStep } from './jumpset'
import { pairWarmups, warmedUpBy, warmupSets, type SavedWarmup, type WarmupSet } from './liftWarmup'
import { repsForSet } from './setLog'

/** Reading the preview and setting the lift or the hangboard up, before the first set */
export const SETUP_SECONDS = 30
/** Writing a lift's set down (kilos and reps) */
export const LOG_SECONDS = 10
/** "Esercizio completato!" before the next preview opens */
export const COMPLETE_SECONDS = 5
/** Changing the weight for a drop, or getting back under the bar after a rest-pause */
const EXTRA_SETUP_SECONDS = 10

type Timed = Pick<
  Exercise,
  | 'type'
  | 'track'
  | 'equipment'
  | 'name'
  | 'illustration'
  | 'kgStep'
  | 'targetKg'
  | 'sets'
  | 'repsPerSet'
  | 'repsTarget'
  | 'hangTime'
  | 'restBetweenReps'
  | 'restBetweenSets'
  | 'jumpset'
  | 'dropset'
  | 'restPause'
>

/** One set of `exercise`: its reps (`hangTime` each, a hang or a rep's tempo) and the rests between them */
function setSeconds(exercise: Timed, set: number): number {
  const reps = exercise.type === 'reps' ? repsForSet(exercise, set) : exercise.repsPerSet
  const work = reps * exercise.hangTime + Math.max(0, reps - 1) * exercise.restBetweenReps
  const logged = exercise.track ? LOG_SECONDS : 0
  const last = set === exercise.sets
  let extras = 0
  if (exercise.dropset && (exercise.dropset.everySet || last)) {
    extras += exercise.dropset.drops * (EXTRA_SETUP_SECONDS + reps * exercise.hangTime + logged)
  }
  if (exercise.restPause && (exercise.restPause.everySet || last)) {
    extras += exercise.restPause.miniSets * (exercise.restPause.restSeconds + reps * exercise.hangTime + logged)
  }
  return work + logged + extras
}

/** The lifts as you do them: what the warm-ups of an estimate start from, instead of the card alone */
export interface LiftsAsDone {
  /** The kilos a lift's first set starts with (last time's), undefined for the card's */
  workKg: (exercise: Timed) => number | undefined
  /** Lifts (by track) with their warm-up turned off */
  warmupOff?: readonly string[]
  /** Warm-ups changed by hand (by track) */
  saved?: Readonly<Record<string, SavedWarmup>>
}

/**
 * The warm-up sets of a lift, on the kilos it starts with: none when it's
 * turned off, or when an earlier lift warmed its muscles
 */
function warmupOf(exercise: Timed, done: readonly Timed[], lifts?: LiftsAsDone): WarmupSet[] {
  if (exercise.track && lifts?.warmupOff?.includes(exercise.track)) return []
  const kg = lifts?.workKg(exercise) ?? exercise.targetKg
  if (!kg || warmedUpBy(exercise, done)) return []
  const saved = exercise.track ? lifts?.saved?.[exercise.track] : undefined
  return warmupSets(exercise, kg, repsForSet(exercise, 1), undefined, saved)
}

/**
 * How long the exercises of a session take as the runner leads them: every
 * set's reps and rests (a jumpset's minute between the two, the set rest
 * after the pair), the warm-up of the lifts with kilos (on the card, or
 * `lifts`: as you do them), the rest before each exercise after the first,
 * and a moment to set up and to log. Seconds.
 */
export function estimateSessionSeconds(exercises: readonly Timed[], lifts?: LiftsAsDone): number {
  const list = [...exercises]
  const done: Timed[] = []
  let total = 0
  let index = 0
  while (index < list.length) {
    const [start, end] = getBlock(list, index)
    const block = list.slice(start, end + 1)
    if (start > 0) total += COMPLETE_SECONDS + list[start].restBetweenSets
    total += block.length * SETUP_SECONDS

    const [first, second] = block.map((ex) => warmupOf(ex, done, lifts))
    const warmup = second?.length ? pairWarmups(first, second, block[1]) : first
    for (const set of warmup) {
      const lift = set.lift ? block[1] : block[0]
      total += set.reps * lift.hangTime + set.restAfter
    }

    const sets: Record<number, number> = {}
    let at = start
    for (;;) {
      sets[at] = (sets[at] ?? 0) + 1
      total += setSeconds(list[at], sets[at])
      const next = getNextJumpsetStep(list, at, (i) => list[i].sets, sets)
      if (!next) break
      if (next.rest) total += next.restSeconds ?? list[at].restBetweenSets
      at = next.index
    }

    done.push(...block)
    index = end + 1
  }
  return total
}

/** An estimate to the nearest 5 minutes, the climber's way: "~45′", "~1h 10′", "~1h" */
export function formatDurationEstimate(seconds: number): string {
  const minutes = Math.max(5, Math.round(seconds / 300) * 5)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `~${m}′`
  return m === 0 ? `~${h}h` : `~${h}h ${String(m).padStart(2, '0')}′`
}

/** A time that really went, to the minute: "48′", "1h 12′" */
export function formatMinutes(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60))
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}′`
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}′`
}
