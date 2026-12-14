import type { CompletedWorkout, Exercise, ResolvedLoad } from '../types'
import { describeOffload, formatLoadKg, formatResolvedLoad } from './benchmarks'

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
      sessions.set(w.id, {
        date: w.date,
        at: w.completedAt,
        total: e.load.total,
        offload: e.load.offload,
        ...(e.load.planned != null ? { planned: e.load.planned } : {}),
      })
      byName.set(e.name, sessions)
    }
  }
  const histories = [...byName.entries()].map(([name, sessions]) => {
    const sorted = [...sessions.values()].sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at))
    return {
      name,
      sessions: sorted.map((s): HangSession => ({ date: s.date, total: s.total, offload: s.offload, ...(s.planned != null ? { planned: s.planned } : {}) })),
      last: sorted[sorted.length - 1],
    }
  })
  return histories
    .sort((a, b) => b.last.date.localeCompare(a.last.date) || b.last.at.localeCompare(a.last.at))
    .map(({ name, sessions }) => ({ name, sessions }))
}

/** "zavorra +3 kg · 70 kg tot" */
export function describeHangSession(s: HangSession): string {
  return `${describeOffload(s.offload)} · ${formatLoadKg(s.total)} kg tot`
}

/** The last session against the one before: "+1 kg", "−2 kg", "=" (null the first time) */
export function hangChange(sessions: readonly HangSession[]): { label: string; tone: 'up' | 'down' | 'same' } | null {
  if (sessions.length < 2) return null
  const diff = roundAdjust(sessions[sessions.length - 1].total - sessions[sessions.length - 2].total)
  if (diff === 0) return { label: '=', tone: 'same' }
  return { label: `${diff > 0 ? '+' : '−'}${formatLoadKg(Math.abs(diff))} kg`, tone: diff > 0 ? 'up' : 'down' }
}
