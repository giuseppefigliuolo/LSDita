import type { CompletedExercise, CompletedWorkout, Exercise, ResolvedLoad } from '../types'
import { formatLoadKg, formatResolvedLoad } from './benchmarks'

/** Kilos one tap on "−" / "+" can move the hangboard load: the plates that go on the belt */
export const HANG_LOAD_STEPS = [0.5, 1, 1.25, 2.5] as const

/** The step until one is picked for the grip */
export const DEFAULT_HANG_STEP = 1

/** The step picked for the grip, or the default one (a step no longer offered counts as none) */
export function hangStepFor(steps: Readonly<Record<string, number>> | undefined, grip: string): number {
  const step = steps?.[grip]
  return HANG_LOAD_STEPS.some((s) => s === step) ? step! : DEFAULT_HANG_STEP
}

/** Kilos moved in the session, kept to the hundredth so steps of 1,25 never drift */
export function roundAdjust(kg: number): number {
  return Math.round(kg * 100) / 100
}

/** How far the session may move the card's load, either way */
export const MAX_HANG_ADJUST = 20

/** A CR load moved by `delta` kilos: more in total, less to take off */
export function adjustResolvedLoad(r: ResolvedLoad, delta: number): ResolvedLoad {
  if (!delta || r.total == null || r.offload == null) return r
  return { ...r, total: r.total + delta, offload: r.offload - delta, adjust: delta }
}

/** The hangboard exercises whose load can be moved in the session: a CR load, with the CR entered */
export function canAdjustLoad(exercise: Pick<Exercise, 'load' | 'resolvedLoad'>): boolean {
  return exercise.load != null && exercise.resolvedLoad?.total != null && exercise.resolvedLoad.offload != null
}

/** The exercise as hung today: its load (numbers and text) moved by `delta` kilos */
export function withLoadAdjust(exercise: Exercise, delta: number | undefined): Exercise {
  if (!delta || !canAdjustLoad(exercise)) return exercise
  const resolvedLoad = adjustResolvedLoad(exercise.resolvedLoad!, delta)
  return { ...exercise, resolvedLoad, weight: formatResolvedLoad(resolvedLoad) }
}

/** "+2 kg sulla scheda", "−1 kg sulla scheda" */
export function describeAdjust(delta: number): string {
  return `${delta > 0 ? '+' : '−'}${formatLoadKg(Math.abs(delta))} kg sulla scheda`
}

/** One session of a hangboard exercise, as hung */
export interface HangSession {
  date: string
  total: number
  offload: number
  /** The card's total, when the session moved it */
  planned?: number
  /**
   * Bodyweight of that day: total + offload, the offload having been worked
   * out from the bodyweight the app had then (Carichi di oggi)
   */
  bodyweight?: number
}

/** Bodyweight of a saved load (total + offload), when it makes sense */
function bodyweightOf(load: { total: number; offload: number }): number | undefined {
  const kg = load.total + load.offload
  return Number.isFinite(kg) && kg > 0 ? kg : undefined
}

/** A hangboard exercise with its sessions, oldest first */
export interface HangHistory {
  name: string
  sessions: HangSession[]
}

/**
 * The hangboard exercises with a CR load in the saved sessions, each with
 * its sessions oldest first (one per session: the last time it was done
 * there). The most recently done exercise first.
 */
export function hangHistories(workouts: readonly CompletedWorkout[]): HangHistory[] {
  const byName = new Map<string, Map<string, HangSession & { at: string }>>()
  for (const w of workouts) {
    if (!Array.isArray(w.exercises)) continue
    for (const e of w.exercises) {
      if (!e.load || typeof e.load.total !== 'number') continue
      const sessions = byName.get(e.name) ?? new Map()
      const bodyweight = bodyweightOf(e.load)
      sessions.set(w.id, {
        date: w.date,
        at: w.completedAt,
        total: e.load.total,
        offload: e.load.offload,
        ...(e.load.planned != null ? { planned: e.load.planned } : {}),
        ...(bodyweight != null ? { bodyweight } : {}),
      })
      byName.set(e.name, sessions)
    }
  }
  const histories = [...byName.entries()].map(([name, sessions]) => {
    const sorted = [...sessions.values()].sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at))
    return {
      name,
      sessions: sorted.map((s): HangSession => {
        const session: HangSession & { at?: string } = { ...s }
        delete session.at
        return session
      }),
      last: sorted[sorted.length - 1],
    }
  })
  return histories
    .sort((a, b) => b.last.date.localeCompare(a.last.date) || b.last.at.localeCompare(a.last.at))
    .map(({ name, sessions }) => ({ name, sessions }))
}

/**
 * The total as a share of the bodyweight of that day (104 = 104%), so losing
 * or gaining weight doesn't pass for getting stronger or weaker. Without the
 * day's bodyweight it uses `fallbackBodyweight` (today's); null when neither is known.
 */
export function hangPercent(s: Pick<HangSession, 'total' | 'bodyweight'>, fallbackBodyweight?: number | null): number | null {
  const bodyweight = s.bodyweight ?? fallbackBodyweight
  if (bodyweight == null || !(bodyweight > 0)) return null
  return (s.total / bodyweight) * 100
}

/** "104% PC" (PC: peso corporeo) */
export function formatPercentBw(percent: number): string {
  return `${Math.round(percent)}% PC`
}

/**
 * The last session against the one before: in % of bodyweight when both days'
 * weight is known ("+2% PC"), otherwise in kilos ("+1 kg"); "=" when the same
 * (null the first time)
 */
export function hangChange(
  sessions: readonly HangSession[],
  fallbackBodyweight?: number | null,
): { label: string; tone: 'up' | 'down' | 'same' } | null {
  if (sessions.length < 2) return null
  const last = sessions[sessions.length - 1]
  const before = sessions[sessions.length - 2]
  const from = hangPercent(before, fallbackBodyweight)
  const to = hangPercent(last, fallbackBodyweight)
  if (from != null && to != null) {
    // The rounded numbers on screen: "103% PC" after "101% PC" is "+2% PC"
    const diff = Math.round(to) - Math.round(from)
    if (diff === 0) return { label: '=', tone: 'same' }
    return { label: `${diff > 0 ? '+' : '−'}${Math.abs(diff)}% PC`, tone: diff > 0 ? 'up' : 'down' }
  }
  const diff = roundAdjust(last.total - before.total)
  if (diff === 0) return { label: '=', tone: 'same' }
  return { label: `${diff > 0 ? '+' : '−'}${formatLoadKg(Math.abs(diff))} kg`, tone: diff > 0 ? 'up' : 'down' }
}

/** A grip hung heavier than ever before */
export interface HangRecord {
  name: string
  /** Total kilos hung in this run */
  total: number
  /** The heaviest total of every other session */
  previous: number
  /** This run's bodyweight, for the "% PC" */
  bodyweight?: number
}

/** The heaviest total ever hung on each grip, by name, leaving out the run `exceptId` */
export function bestHangTotals(workouts: readonly CompletedWorkout[], exceptId?: string): Map<string, number> {
  const best = new Map<string, number>()
  for (const w of workouts) {
    if (w.id === exceptId || !Array.isArray(w.exercises)) continue
    for (const e of w.exercises) {
      if (!e.load || typeof e.load.total !== 'number' || !Number.isFinite(e.load.total)) continue
      best.set(e.name, Math.max(best.get(e.name) ?? -Infinity, e.load.total))
    }
  }
  return best
}

/**
 * The grips of this run hung heavier than the heaviest of every other
 * session (`best`, from bestHangTotals), in the order they were done. A grip
 * done for the first time has nothing to beat; an exercise ended before its
 * first set doesn't count.
 */
export function findHangRecords(run: readonly CompletedExercise[], best: ReadonlyMap<string, number>): HangRecord[] {
  const heaviest = new Map<string, HangRecord>()
  for (const e of run) {
    if (!e.load || typeof e.load.total !== 'number' || !Number.isFinite(e.load.total) || e.setsDone < 1) continue
    const previous = best.get(e.name)
    if (previous == null || e.load.total <= previous) continue
    if ((heaviest.get(e.name)?.total ?? -Infinity) >= e.load.total) continue
    const bodyweight = bodyweightOf(e.load)
    heaviest.set(e.name, { name: e.name, total: e.load.total, previous, ...(bodyweight != null ? { bodyweight } : {}) })
  }
  return [...heaviest.values()]
}

/**
 * The hangboard records a run written down by hand (or corrected) brings:
 * its grips above the best of every other session, less those the run
 * already held at that load before the change (a corrected run doesn't
 * celebrate twice; an interrupted one never got to its final screen)
 */
export function newHangRecords(
  workouts: readonly CompletedWorkout[],
  run: CompletedWorkout,
  previous?: CompletedWorkout | null,
): HangRecord[] {
  const best = bestHangTotals(workouts.filter((w) => w.id !== run.id && w.id !== previous?.id))
  const had = previous && !previous.partial && Array.isArray(previous.exercises) ? findHangRecords(previous.exercises, best) : []
  return findHangRecords(run.exercises ?? [], best).filter((r) => !had.some((h) => h.name === r.name && h.total >= r.total))
}
