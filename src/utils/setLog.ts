import type { Exercise, LoggedSet, SetLogEntry } from '../types'
import { formatKg } from './benchmarks'
import { isInWeekOf } from './dateUtils'

/** Default −/+ step of the kilos in the set log */
export const DEFAULT_KG_STEP = 2.5

export function setLogEntryId(track: string, runId: string): string {
  return `${track}:${runId}`
}

/** Sets actually logged, in order */
export function loggedSets(entry: Pick<SetLogEntry, 'sets'>): LoggedSet[] {
  return entry.sets.filter((s): s is LoggedSet => s != null)
}

/** Newest first: by date, then by run start (runIds are start times) */
export function sortEntries(entries: SetLogEntry[]): SetLogEntry[] {
  return [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || Number(b.runId) - Number(a.runId),
  )
}

/** The lift's history, newest first, leaving out entries with no set and the run under way */
export function getTrackHistory(
  entries: SetLogEntry[],
  track: string,
  excludeRunId?: string,
): SetLogEntry[] {
  return sortEntries(
    entries.filter(
      (e) => e.track === track && e.runId !== excludeRunId && loggedSets(e).length > 0,
    ),
  )
}

/**
 * "85 kg × 8 · 8 · 6" when every set has the same weight,
 * "80 kg × 8 · 85 kg × 6" otherwise; "—" with no set.
 */
export function formatSets(sets: (LoggedSet | null)[]): string {
  const done = sets.filter((s): s is LoggedSet => s != null)
  if (done.length === 0) return '—'
  const sameKg = done.every((s) => s.kg === done[0].kg)
  if (sameKg) return `${formatKg(done[0].kg)} kg × ${done.map((s) => s.reps).join(' · ')}`
  return done.map((s) => `${formatKg(s.kg)} kg × ${s.reps}`).join(' · ')
}

/**
 * What the set log starts from for set `set` (1-based): the kilos of the
 * previous set of this run, else the planned load, else the same set last
 * time; the reps the program asks for.
 */
export function suggestSet(
  exercise: Pick<Exercise, 'targetKg' | 'repsPerSet'>,
  set: number,
  thisRun: SetLogEntry | undefined,
  last: SetLogEntry | undefined,
): LoggedSet {
  const previous = thisRun?.sets.slice(0, set - 1).filter((s): s is LoggedSet => s != null).pop()
  const lastSame = last?.sets[set - 1] ?? (last ? loggedSets(last).pop() : undefined)
  const kg = previous?.kg ?? exercise.targetKg ?? lastSame?.kg ?? 0
  return { kg, reps: exercise.repsPerSet }
}

/** Estimated one-rep max (Epley), to compare sets of different reps */
export function estimateOneRepMax(set: LoggedSet): number {
  if (set.reps <= 0) return 0
  if (set.reps === 1) return set.kg
  return set.kg * (1 + set.reps / 30)
}

/** The heaviest set by estimated max over a history, with the entry it comes from */
export function getBestSet(
  entries: SetLogEntry[],
): { set: LoggedSet; entry: SetLogEntry } | null {
  let best: { set: LoggedSet; entry: SetLogEntry } | null = null
  for (const entry of entries) {
    for (const set of loggedSets(entry)) {
      if (!best || estimateOneRepMax(set) > estimateOneRepMax(best.set)) best = { set, entry }
    }
  }
  return best
}

/** Kilos within 0–500, rounded to 0.25 (a typo or a cleared field never becomes a record) */
export function clampKg(kg: number): number {
  if (!Number.isFinite(kg)) return 0
  return Math.min(500, Math.max(0, Math.round(kg * 4) / 4))
}

/** Sets logged in the local Monday–Sunday week of `now` ("Serie" on Home in PT mode) */
export function setsThisWeek(entries: readonly SetLogEntry[], now: Date = new Date()): number {
  return entries.reduce((n, e) => (isInWeekOf(e.date, now) ? n + loggedSets(e).length : n), 0)
}
