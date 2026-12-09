import type { Exercise, LoggedSet, SetLogEntry } from '../types'
import { formatKg } from './benchmarks'
import { kgText } from './plates'
import { isInWeekOf, parseLocalDate, toLocalISODate } from './dateUtils'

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
  if (sameKg) return `${kgText(done[0].kg)} kg × ${done.map((s) => s.reps).join(' · ')}`
  return done.map((s) => `${kgText(s.kg)} kg × ${s.reps}`).join(' · ')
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
/**
 * The −/+ steps for the kilos, picked by tapping the step: fine for small
 * jumps (a +1 or +1,25 on weighted pull-ups), big to climb fast
 */
export const KG_STEPS = [0.5, 1, 1.25, 2.5, 5] as const

/** The step after `step` in KG_STEPS, round the clock (any other value starts over) */
export function nextKgStep(step: number): number {
  const i = KG_STEPS.findIndex((s) => s === step)
  return KG_STEPS[(i + 1) % KG_STEPS.length]
}

export function clampKg(kg: number): number {
  if (!Number.isFinite(kg)) return 0
  return Math.min(500, Math.max(0, Math.round(kg * 4) / 4))
}

/** Sets logged in the local Monday–Sunday week of `now` ("Serie" on Home in PT mode) */
export function setsThisWeek(entries: readonly SetLogEntry[], now: Date = new Date()): number {
  return entries.reduce((n, e) => (isInWeekOf(e.date, now) ? n + loggedSets(e).length : n), 0)
}

/** How a set beat the lift's history */
export type RecordKind = 'max' | 'reps'

export interface SetRecord {
  /** max: best estimated max ever; reps: most kilos ever for that many reps */
  kind: RecordKind
  set: LoggedSet
  /** The set it beat */
  previous: LoggedSet
}

/** Estimated maxes this close count as equal (rounding in the kilos) */
const MAX_EPSILON = 0.01

/**
 * Whether `set` is a personal record against the lift's earlier sets: a
 * higher estimated max (Epley) than any of them, or else more kilos than ever
 * at the same reps. The first time a lift is logged is no record (nothing to
 * beat), nor is a set without kilos.
 */
export function detectRecord(history: readonly LoggedSet[], set: LoggedSet): SetRecord | null {
  if (set.kg <= 0 || set.reps <= 0) return null
  const done = history.filter((s) => s.kg > 0 && s.reps > 0)
  if (done.length === 0) return null

  const best = done.reduce((a, b) => (estimateOneRepMax(b) > estimateOneRepMax(a) ? b : a))
  if (estimateOneRepMax(set) > estimateOneRepMax(best) + MAX_EPSILON) {
    return { kind: 'max', set, previous: best }
  }
  const sameReps = done.filter((s) => s.reps === set.reps)
  if (sameReps.length === 0) return null
  const heaviest = sameReps.reduce((a, b) => (b.kg > a.kg ? b : a))
  return set.kg > heaviest.kg ? { kind: 'reps', set, previous: heaviest } : null
}

/** Oldest first: by date, then by run start */
function chronological(entries: readonly SetLogEntry[]): SetLogEntry[] {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date) || Number(a.runId) - Number(b.runId))
}

/** Every logged set of a lift, oldest first (drops and mini-sets left out) */
export function trackSets(entries: readonly SetLogEntry[], track: string): LoggedSet[] {
  return chronological(entries.filter((e) => e.track === track)).flatMap(loggedSets)
}

/**
 * Records start once a lift has 3 weeks of history: in the first weeks the
 * loads are still being found and nearly every set would be "Nuovo record!".
 */
export const RECORD_WARMUP_DAYS = 21

/** The day records open for a lift first logged on `firstDate` (YYYY-MM-DD) */
function recordsOpenFrom(firstDate: string): string {
  const day = parseLocalDate(firstDate)
  day.setDate(day.getDate() + RECORD_WARMUP_DAYS)
  return toLocalISODate(day)
}

/** Whether a set logged on `date` can be a record, for a lift first logged on `firstDate` */
export function recordsOpen(firstDate: string | undefined, date: string = toLocalISODate()): boolean {
  return firstDate != null && date >= recordsOpenFrom(firstDate)
}

/** The day a lift was first logged, if ever */
export function trackFirstDate(entries: readonly SetLogEntry[], track: string): string | undefined {
  return chronological(entries.filter((e) => e.track === track && loggedSets(e).length > 0))[0]?.date
}

export interface RecordEvent extends SetRecord {
  track: string
  exerciseName: string
  date: string
  weekNumber: number
}

/** Every record set so far, replaying the log in order; newest first (none in a lift's first RECORD_WARMUP_DAYS) */
export function listRecords(entries: readonly SetLogEntry[]): RecordEvent[] {
  const history = new Map<string, LoggedSet[]>()
  const events: RecordEvent[] = []
  const firstDates = new Map<string, string>()
  for (const entry of chronological(entries)) {
    const sets = history.get(entry.track) ?? []
    const loggedNow = loggedSets(entry)
    if (loggedNow.length > 0 && !firstDates.has(entry.track)) firstDates.set(entry.track, entry.date)
    const open = recordsOpen(firstDates.get(entry.track), entry.date)
    for (const set of loggedNow) {
      const record = open ? detectRecord(sets, set) : null
      if (record) {
        events.push({
          ...record,
          track: entry.track,
          exerciseName: entry.exerciseName,
          date: entry.date,
          weekNumber: entry.weekNumber,
        })
      }
      sets.push(set)
    }
    history.set(entry.track, sets)
  }
  return events.reverse()
}

/** "massimale stimato 107 kg" or "a 8 rep": what kind of record, in words */
export function describeRecord(record: Pick<SetRecord, 'kind' | 'set'>): string {
  return record.kind === 'max'
    ? `massimale stimato ${formatKg(Math.round(estimateOneRepMax(record.set) * 2) / 2)} kg`
    : `record a ${record.set.reps} rep`
}
