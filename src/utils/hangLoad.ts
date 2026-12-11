import type { CompletedWorkout, Exercise, ResolvedLoad } from '../types'
import { describeOffload, formatKg, formatResolvedLoad } from './benchmarks'

/** Kilos one tap on "−" / "+" moves the hangboard load */
export const HANG_LOAD_STEP = 1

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
  return `${delta > 0 ? '+' : '−'}${formatKg(Math.abs(delta))} kg sulla scheda`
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
  return `${describeOffload(s.offload)} · ${formatKg(s.total)} kg tot`
}

/** The last session against the one before: "+1 kg", "−2 kg", "=" (null the first time) */
export function hangChange(sessions: readonly HangSession[]): { label: string; tone: 'up' | 'down' | 'same' } | null {
  if (sessions.length < 2) return null
  const diff = Math.round((sessions[sessions.length - 1].total - sessions[sessions.length - 2].total) * 10) / 10
  if (diff === 0) return { label: '=', tone: 'same' }
  return { label: `${diff > 0 ? '+' : '−'}${formatKg(Math.abs(diff))} kg`, tone: diff > 0 ? 'up' : 'down' }
}
