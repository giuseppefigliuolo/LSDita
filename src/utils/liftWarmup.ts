import type { Exercise, LoggedSet } from '../types'
import { DEFAULT_KG_STEP, warmupKgText } from './setLog'
import { DEFAULT_BAR_KG } from './plates'

/**
 * How a lift is warmed up before its first set, by what kind of lift it is:
 * - heavy: the big barbell lifts (bench press, deadlifts, squats): 3 sets
 * - standard: the other multi-joint lifts (lat machine, rows, presses,
 *   lunges): 2 sets, 1 when the load is light
 * - light: one-joint lifts (lateral raises, curls, push downs, calves): 1 set
 * - ballast: weighted pull-ups and dips: a set at bodyweight, then one with
 *   half the ballast
 */
export type WarmupKind = 'heavy' | 'standard' | 'light' | 'ballast'

/** One warm-up set: kilos (the ballast on weighted pull-ups, 0 = bodyweight) × reps */
export interface WarmupSet extends LoggedSet {
  /** Seconds of rest after it, before the next warm-up set or the first real set */
  restAfter: number
  /** In a jumpset's shared warm-up: the partner's set (none = the lift on screen) */
  lift?: Pick<Exercise, 'name' | 'equipment' | 'track' | 'kgStep'>
}

/** A lift's warm-up as changed by hand, with the first set's kilos it led to */
export interface SavedWarmup {
  /** The kilos of the lift's first real set when it was done: the next ramps scale from them */
  workKg: number
  sets: LoggedSet[]
}

/** Rest after a warm-up set */
export const WARMUP_REST = 60
/** Rest after the last warm-up set of a heavy lift, before its first real set */
export const WARMUP_REST_HEAVY = 90

/** Exercises where the "weight" is a backpack or the body: nothing to ramp */
const NO_RAMP: ReadonlySet<Exercise['equipment']> = new Set([
  'bodyweight',
  'yoga_mat',
  'hangboard',
  'fitness_band',
  'wooden_balls',
])

/**
 * One-joint lifts, by name or drawing: lateral and rear-delt raises, flys,
 * curls, push downs and triceps extensions, kickbacks, calves, wrists,
 * pullovers, hyperextensions, leg extension and leg curl. "Alzate" only as a
 * word of its own: push-ups with the feet "rialzati" are a chest lift.
 */
const ONE_JOINT =
  /\balzat|raise|delt|fly|croci|curl|push.?down|tricip|tricep|kickback|estension|extension|calf|polpacc|polso|wrist|pullover|face.?pull/i

/** What kind of lift `exercise` is, logged or not, with kilos or not; null for a hang or a stretch */
function liftKind(exercise: Pick<Exercise, 'type' | 'equipment' | 'name' | 'illustration'>): WarmupKind | null {
  if (exercise.type !== 'reps' || exercise.equipment === 'hangboard') return null
  if (exercise.equipment === 'pull_up_bar') return 'ballast'
  if (ONE_JOINT.test(`${exercise.name} ${exercise.illustration}`)) return 'light'
  return exercise.equipment === 'barbell' ? 'heavy' : 'standard'
}

/** How `exercise` is warmed up, or null when it isn't (not logged, no kilos to ramp, not a lift) */
export function warmupKind(
  exercise: Pick<Exercise, 'type' | 'track' | 'equipment' | 'name' | 'illustration'>,
): WarmupKind | null {
  if (!exercise.track || NO_RAMP.has(exercise.equipment)) return null
  return liftKind(exercise)
}

/** A lift loaded in kilos (not the body, not a ballast): one that can't start from nothing */
export function liftedInKg(exercise: Pick<Exercise, 'type' | 'track' | 'equipment' | 'name' | 'illustration'>): boolean {
  const kind = warmupKind(exercise)
  return kind != null && kind !== 'ballast'
}

/**
 * The muscle group a lift works the most. Arms are two groups (a curl
 * doesn't warm up a push down); the core and the forearms never warm
 * anything up.
 */
export type MuscleGroup = 'dorso' | 'petto' | 'spalle' | 'gambe' | 'bicipiti' | 'tricipiti' | 'core' | 'avambracci'

/** Checked in this order: the first match wins ("leg curl" is legs, "curl alla lat machine" biceps) */
const MUSCLE_GROUPS: [MuscleGroup, RegExp][] = [
  ['core', /leg.?raise|ginocchia al petto|russian twist|crunch|plank|addominal/i],
  ['avambracci', /polso|wrist/i],
  [
    'gambe',
    /squat|affond|lunge|stacc|deadlift|rdl|leg.?(press|ext|curl)|hip.?thrust|glute|calf|polpacc|pistol|hyperextension|good.?morning/i,
  ],
  ['bicipiti', /curl|bicip/i],
  ['tricipiti', /push.?down|tricip|tricep|kickback|french|bench.?dip/i],
  ['spalle', /\balzat|raise|delt|shoulder|military|lento avanti|arnold|face.?pull|al mento|upright/i],
  ['dorso', /trazion|pull.?up|chin.?up|lat.?machine|pulldown|rematore|row|pulley|pullover/i],
  ['petto', /panca|bench|spint|press|push.?up|piegament|dip|croci|fly|chest/i],
]

/** The muscle group of a lift, by name or drawing; null when it can't tell */
export function muscleGroup(exercise: Pick<Exercise, 'name' | 'illustration'>): MuscleGroup | null {
  const text = `${exercise.name} ${exercise.illustration}`
  return MUSCLE_GROUPS.find(([, re]) => re.test(text))?.[0] ?? null
}

/** How much a kind of lift warms up its muscles: a light lift doesn't ready them for a heavy one */
const KIND_RANK: Record<WarmupKind, number> = { light: 1, standard: 2, ballast: 2, heavy: 3 }

/**
 * The lift done earlier in the session that already warmed up the muscles of
 * `exercise`, so it needs no warm-up of its own: same muscle group and at
 * least as demanding (pull-ups → lat machine or rows, lat machine →
 * pullover; never lateral raises → shoulder press, nor leg curls → squats).
 * Core and forearms don't count.
 */
export function warmedUpBy<T extends Pick<Exercise, 'type' | 'equipment' | 'name' | 'illustration'>>(
  exercise: Pick<Exercise, 'type' | 'track' | 'equipment' | 'name' | 'illustration' | 'approachSets'>,
  done: readonly T[],
): T | null {
  // The card asks for this lift's warm-up, whatever came before
  if (exercise.approachSets) return null
  const kind = warmupKind(exercise)
  const group = muscleGroup(exercise)
  if (!kind || !group || group === 'core' || group === 'avambracci') return null
  return (
    done.find((d) => {
      // A lift done warms its muscles logged or not (a bodyweight pull-up warms the back up too)
      const dKind = liftKind(d)
      return dKind != null && muscleGroup(d) === group && KIND_RANK[dKind] >= KIND_RANK[kind]
    }) ?? null
  )
}

type Ramp = { percent: number; reps: number }[]

/** The three warm-up sets a card asks for (`approachSets`): lighter ones before a one-joint lift */
const ASKED_RAMP: Ramp = [
  { percent: 0.5, reps: 8 },
  { percent: 0.7, reps: 4 },
  { percent: 0.85, reps: 2 },
]
const ASKED_LIGHT_RAMP: Ramp = [
  { percent: 0.4, reps: 10 },
  { percent: 0.55, reps: 8 },
  { percent: 0.7, reps: 6 },
]

/** The ramps, as a share of the first set's kilos */
function rampFor(kind: Exclude<WarmupKind, 'ballast'>, workKg: number, workReps: number, dumbbells: boolean): Ramp {
  // A light set to get the blood in, about as many reps as the real ones (6 to 10)
  const single: Ramp = [{ percent: 0.5, reps: Math.min(10, Math.max(6, workReps)) }]
  if (kind === 'light') return single
  if (kind === 'heavy') {
    return workKg >= 50
      ? [
          { percent: 0.5, reps: 8 },
          { percent: 0.7, reps: 4 },
          { percent: 0.85, reps: 2 },
        ]
      : [
          { percent: 0.5, reps: 8 },
          { percent: 0.75, reps: 3 },
        ]
  }
  // Dumbbells are kilos per hand: 20 each is already a real load
  const loaded = dumbbells ? workKg >= 20 : workKg >= 30
  return loaded
    ? [
        { percent: 0.55, reps: 6 },
        { percent: 0.75, reps: 3 },
      ]
    : single
}

/**
 * Kilos a warm-up set is rounded to: the lift's own step, or 5 kg on a bar,
 * a stack or a cable from 40 kg up (a warm-up needs no small plates)
 */
function warmupStep(exercise: Pick<Exercise, 'equipment' | 'kgStep'>, workKg: number): number {
  const step = exercise.kgStep ?? DEFAULT_KG_STEP
  return exercise.equipment !== 'dumbbells' && workKg >= 40 ? Math.max(step, 5) : step
}

function roundTo(kg: number, step: number): number {
  return Math.round(Math.round(kg / step) * step * 100) / 100
}

/**
 * The warm-up sets before the first real set of `exercise`, done with
 * `workKg` × `workReps`: lighter and fewer reps going up, each lighter than
 * the next and than the real set. Nothing when there's nothing to ramp (no
 * kilos, or so few that a lighter set rounds to them).
 */
export function warmupSets(
  exercise: Pick<Exercise, 'type' | 'track' | 'equipment' | 'name' | 'illustration' | 'kgStep' | 'approachSets'>,
  workKg: number,
  workReps: number,
  barKg: number = DEFAULT_BAR_KG,
  /** The lift's warm-up as changed by hand last time: it wins over the ramp */
  saved?: SavedWarmup,
): WarmupSet[] {
  const kind = warmupKind(exercise)
  if (!kind || !(workKg > 0)) return []
  const own = saved ? fromSaved(exercise, kind, saved, workKg, barKg) : []
  if (own.length > 0) return own

  if (kind === 'ballast') {
    // Bodyweight first, a few reps; then half the ballast if that's a real step
    const reps = Math.min(5, Math.max(3, workReps))
    const half = roundTo(workKg / 2, exercise.kgStep ?? 1)
    const sets: LoggedSet[] = [{ kg: 0, reps }]
    if (half >= 2.5 && half < workKg) sets.push({ kg: half, reps: 3 })
    return withRests(sets, kind)
  }

  const step = warmupStep(exercise, workKg)
  const floor = exercise.equipment === 'barbell' ? barKg : 0
  const sets: LoggedSet[] = []
  const ramp = !exercise.approachSets
    ? rampFor(kind, workKg, workReps, exercise.equipment === 'dumbbells')
    : kind === 'light'
      ? ASKED_LIGHT_RAMP
      : ASKED_RAMP
  for (const { percent, reps } of ramp) {
    const kg = Math.max(floor, roundTo(workKg * percent, step))
    const previous = sets[sets.length - 1]
    // Never as heavy as the real set, never twice the same
    if (kg <= 0 || kg >= workKg || (previous && kg <= previous.kg)) continue
    sets.push({ kg, reps })
  }
  return withRests(sets, kind)
}

/**
 * A warm-up changed by hand, for a first set of `workKg`: as it was when the
 * kilos are the same; else each set's kilos moved as much as the set's
 * (40 of 80 → 45 of 90), rounded like the ramp, bodyweight staying
 * bodyweight. A set as heavy as the real one goes, and one that rounds to the
 * kilos of the set before it.
 */
function fromSaved(
  exercise: Pick<Exercise, 'equipment' | 'kgStep'>,
  kind: WarmupKind,
  saved: SavedWarmup,
  workKg: number,
  barKg: number,
): WarmupSet[] {
  if (saved.workKg === workKg || !(saved.workKg > 0)) return withRests(saved.sets, kind)
  const ratio = workKg / saved.workKg
  const step = kind === 'ballast' ? (exercise.kgStep ?? 1) : warmupStep(exercise, workKg)
  const floor = exercise.equipment === 'barbell' ? barKg : 0
  const sets: LoggedSet[] = []
  saved.sets.forEach((set, i) => {
    const kg = set.kg > 0 ? Math.max(floor, roundTo(set.kg * ratio, step)) : 0
    const previous = sets[sets.length - 1]
    if (kg >= workKg) return
    if (previous && kg <= previous.kg && set.kg > saved.sets[i - 1].kg) return
    sets.push({ kg, reps: set.reps })
  })
  return withRests(sets, kind)
}

function withRests(sets: LoggedSet[], kind: WarmupKind): WarmupSet[] {
  return sets.map((set, i) => ({
    ...set,
    restAfter: kind === 'heavy' && i === sets.length - 1 ? WARMUP_REST_HEAVY : WARMUP_REST,
  }))
}

/** "40 kg × 8 · 55 kg × 4 · 70 kg × 2" */
export function formatWarmup(exercise: Pick<Exercise, 'equipment'>, sets: readonly LoggedSet[]): string {
  return sets.map((s) => `${warmupKgText(exercise, s.kg)} × ${s.reps}`).join(' · ')
}

/**
 * Said when warm-up set `index` (0-based) of `count` starts: "Riscaldamento
 * 2 di 3: 55 kg per 4"; the first one names the lift, which may come with
 * no preview (the second lift of a jumpset)
 */
export function warmupCue(
  exercise: Pick<Exercise, 'name' | 'equipment'>,
  set: LoggedSet,
  index: number,
  count: number,
  /** Says the lift's name: on the first set, and on every set of a jumpset's shared warm-up */
  named = index === 0,
): string {
  const line = `Riscaldamento ${index + 1} di ${count}: ${warmupKgText(exercise, set.kg)} per ${set.reps}`
  return named ? `${exercise.name.trim()}. ${line}` : line
}

/**
 * A jumpset's warm-up, done like the jumpset: a set of the first lift, then
 * one of the partner with no rest between them, then the rest (the longer of
 * the two). The partner's sets carry `lift`.
 */
export function pairWarmups(
  first: readonly WarmupSet[],
  second: readonly WarmupSet[],
  partner: Pick<Exercise, 'name' | 'equipment' | 'track' | 'kgStep'>,
): WarmupSet[] {
  const out: WarmupSet[] = []
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    const a = first[i]
    const b = second[i]
    if (a) out.push({ ...a, restAfter: b ? 0 : a.restAfter })
    if (b) out.push({ ...b, lift: partner, restAfter: Math.max(a?.restAfter ?? 0, b.restAfter) })
  }
  return out
}
