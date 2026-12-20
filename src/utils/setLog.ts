import type { Exercise, LoggedSet, SetLogEntry } from '../types'
import { formatKg } from './benchmarks'
import { kgText } from './plates'
import { toLocalISODate } from './dateUtils'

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
 * The kilos of a warm-up set as the lift writes them: "50 kg", "+5 kg" of
 * ballast, "corpo libero" for none
 */
export function warmupKgText(exercise: Partial<Pick<Exercise, 'equipment'>>, kg: number): string {
  if (exercise.equipment !== 'pull_up_bar') return `${kgText(kg)} kg`
  return kg > 0 ? `+${kgText(kg)} kg` : 'corpo libero'
}

/**
 * A set of a lift: "80 kg × 8", "corpo libero × 8" on pull-ups; with no
 * kilos (dumbbells never weighed, push-ups with no backpack) just the reps,
 * "12 ripetizioni", never "0 kg × 12". A lift the card no longer has (no
 * equipment known) reads its kilos plain.
 */
export function liftSetText(exercise: Partial<Pick<Exercise, 'equipment'>>, kg: number, reps: number | string): string {
  if (kg <= 0 && exercise.equipment !== 'pull_up_bar') return `${reps} ${String(reps) === '1' ? 'ripetizione' : 'ripetizioni'}`
  return `${warmupKgText(exercise, kg)} × ${reps}`
}

/**
 * "85 kg × 8 · 8 · 6" when every set has the same weight,
 * "80 kg × 8 · 85 kg × 6" otherwise; "—" with no set. Each set reads as
 * liftSetText does: "12 · 12 · 10 ripetizioni" with no kilos, "+5 kg × 8"
 * of ballast on pull-ups.
 */
export function formatSets(sets: (LoggedSet | null)[], exercise: Partial<Pick<Exercise, 'equipment'>> = {}): string {
  const done = sets.filter((s): s is LoggedSet => s != null)
  if (done.length === 0) return '—'
  const sameKg = done.every((s) => s.kg === done[0].kg)
  if (sameKg) return liftSetText(exercise, done[0].kg, done.map((s) => s.reps).join(' · '))
  return done.map((s) => liftSetText(exercise, s.kg, s.reps)).join(' · ')
}

/**
 * The reps set `set` (1-based) aims for: the coach's per-set reps when the
 * target lists them ("8 · 8 · 6": the third set is 6, a fourth one too),
 * else `repsPerSet`
 */
export function repsForSet(exercise: Pick<Exercise, 'repsPerSet' | 'repsTarget'>, set: number): number {
  const perSet = exercise.repsTarget?.split('·').map((part) => part.trim())
  if (!perSet || perSet.length < 2 || !perSet.every((part) => /^\d+$/.test(part))) return exercise.repsPerSet
  return Number(perSet[Math.min(Math.max(set, 1), perSet.length) - 1])
}

/**
 * What the set log starts from for set `set` (1-based), with the reps the
 * program asks for that set. The kilos:
 * - the previous set of this run;
 * - else what you lifted last time (the same set, else its last one), unless
 *   the card changed the load since then (`plannedThen`: the load planned in
 *   the week of last time). Then the card's new load, unless you already went
 *   that far: a coach's +5 starts you 5 up, but never below what you lifted;
 * - else the planned load, else 0.
 */
export function suggestSet(
  exercise: Pick<Exercise, 'targetKg' | 'repsPerSet' | 'repsTarget'>,
  set: number,
  thisRun: SetLogEntry | undefined,
  last: SetLogEntry | undefined,
  plannedThen?: number,
): LoggedSet {
  const reps = repsForSet(exercise, set)
  const previous = thisRun?.sets.slice(0, set - 1).filter((s): s is LoggedSet => s != null).pop()
  if (previous) return { kg: previous.kg, reps }
  const lastSame = last?.sets[set - 1] ?? (last ? loggedSets(last).pop() : undefined)
  const planned = exercise.targetKg
  if (!lastSame) return { kg: planned ?? 0, reps }
  if (planned == null || plannedThen == null || planned === plannedThen) return { kg: lastSame.kg, reps }
  const kg = planned > plannedThen ? Math.max(lastSame.kg, planned) : Math.min(lastSame.kg, planned)
  return { kg, reps }
}

/** Estimated one-rep max (Epley), to compare sets of different reps */
export function estimateOneRepMax(set: LoggedSet): number {
  if (set.reps <= 0) return 0
  if (set.reps === 1) return set.kg
  return set.kg * (1 + set.reps / 30)
}

/**
 * The heaviest set by estimated max over a history, with the entry it comes
 * from. Even maxes (bodyweight pull-ups at 0 kg are all 0) go to more kilos,
 * then more reps.
 */
export function getBestSet(
  entries: SetLogEntry[],
): { set: LoggedSet; entry: SetLogEntry } | null {
  let best: { set: LoggedSet; entry: SetLogEntry } | null = null
  for (const entry of entries) {
    for (const set of loggedSets(entry)) {
      if (!best) {
        best = { set, entry }
        continue
      }
      const max = estimateOneRepMax(set)
      const bestMax = estimateOneRepMax(best.set)
      if (max > bestMax || (max === bestMax && heavier(set, best.set))) best = { set, entry }
    }
  }
  return best
}

/** Kilos first, then reps: how the coach reads a set against another */
function heavier(a: LoggedSet, b: LoggedSet): boolean {
  return a.kg > b.kg || (a.kg === b.kg && a.reps > b.reps)
}

/**
 * The top set of some sessions: the most kilos, then the most reps. What a
 * session is compared by against the last one ("+2,5 kg", "−1 rep"), so the
 * change reads on the load: a lighter set with many reps (a record by
 * estimated max) doesn't make it "−10 kg".
 */
export function topSet(entries: readonly SetLogEntry[]): LoggedSet | null {
  let top: LoggedSet | null = null
  for (const set of entries.flatMap(loggedSets)) {
    if (!top || heavier(set, top)) top = set
  }
  return top
}

/**
 * The −/+ steps for the kilos, picked by tapping the step: fine for small
 * jumps (a +1 or +1,25 on weighted pull-ups), big to climb fast
 */
export const KG_STEPS = [0.5, 1, 1.25, 2.5, 5] as const

/** The largest kilo step a lift may have: two 25 kg plates on a bar */
export const MAX_KG_STEP = 50

/**
 * A kilo step a lift may have: more than 0 and at most MAX_KG_STEP. A
 * program may give a lift its own (1,5 or 3 kg), so any such number goes.
 */
export function isKgStep(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x) && x > 0 && x <= MAX_KG_STEP
}

/**
 * The step after `step`, round the clock, in KG_STEPS plus the lift's own
 * step from the card (`own`: the dumbbells' 2 kg comes round again). Any
 * other value starts over.
 */
export function nextKgStep(step: number, own?: number): number {
  const steps = own == null || KG_STEPS.some((s) => s === own) ? [...KG_STEPS] : [...KG_STEPS, own].sort((a, b) => a - b)
  const i = steps.findIndex((s) => s === step)
  return steps[(i + 1) % steps.length]
}

/** Kilos within 0–500, rounded to 0.25 (a typo or a cleared field never becomes a record) */
export function clampKg(kg: number): number {
  if (!Number.isFinite(kg)) return 0
  return Math.min(500, Math.max(0, Math.round(kg * 4) / 4))
}

/** Sets logged in week `weekNumber` of the program ("Serie" on Home in PT mode) */
export function setsInWeek(entries: readonly SetLogEntry[], programId: string, weekNumber: number): number {
  return entries.reduce(
    (n, e) => (e.programId === programId && e.weekNumber === weekNumber ? n + loggedSets(e).length : n),
    0,
  )
}

/**
 * Everything in the log: the sets (drops and mini-sets left out, like
 * "Serie" everywhere) and the volume, kilos × reps of every set, drops and
 * mini-sets included (all work done)
 */
export function setLogTotals(entries: readonly SetLogEntry[]): { sets: number; volumeKg: number } {
  let sets = 0
  let volumeKg = 0
  for (const entry of entries) {
    const main = loggedSets(entry)
    sets += main.length
    for (const set of [...main, ...Object.values(entry.extras ?? {}).flat()]) volumeKg += set.kg * set.reps
  }
  return { sets, volumeKg }
}

/** "850 kg" up to a ton, then "12,4 t" */
export function formatVolume(kg: number): string {
  // Rounded first: 999,6 kg is "1 t", not "1000 kg"
  return Math.round(kg) < 1000 ? `${Math.round(kg)} kg` : `${formatKg(kg / 1000)} t`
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
/** "10–12" (or "10-12") as the coach writes a range of reps: its two ends, else null */
export function parseRepsRange(target: string | undefined): [number, number] | null {
  const match = target?.match(/^\s*(\d+)\s*[–-]\s*(\d+)\s*$/)
  return match ? [Number(match[1]), Number(match[2])] : null
}

/**
 * The reps to show for set `set` (1-based) while you do it: the coach's range
 * as written ("10–12": anywhere in it is right), else that set's reps
 * ("8 · 8 · 6" → 8, 8, 6), else `repsPerSet`
 */
export function repsGoal(exercise: Pick<Exercise, 'repsPerSet' | 'repsTarget'>, set: number): string {
  const range = parseRepsRange(exercise.repsTarget)
  return range ? `${range[0]}–${range[1]}` : String(repsForSet(exercise, set))
}

/** Whether the target lists each set's reps ("8 · 8 · 6") */
export function hasRepsPerSet(exercise: Pick<Exercise, 'repsTarget'>): boolean {
  return (exercise.repsTarget?.split('·').length ?? 0) > 1
}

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
 * The sets a set of this run has to beat to be a record: the lift's other
 * runs, and this run's sets before `setNumber` only. A set redone after a
 * crash is never measured against its own first try.
 */
export function recordHistory(
  entries: readonly SetLogEntry[],
  track: string,
  runId: string,
  setNumber: number,
): LoggedSet[] {
  const others = trackSets(entries.filter((e) => e.runId !== runId), track)
  const thisRun = entries.find((e) => e.track === track && e.runId === runId)
  const before = thisRun ? thisRun.sets.slice(0, setNumber - 1).filter((s): s is LoggedSet => s != null) : []
  return [...others, ...before]
}

/**
 * Records start on a lift's 4th day: in the first sessions the loads are
 * still being found and nearly every set would be "Nuovo record!". Days, not
 * weeks: a try-out session followed by a month off is still one day of
 * history, and a session started over the same day counts once.
 */
export const RECORD_WARMUP_SESSIONS = 3

/** The days before `date` the lift has a logged set on */
function daysBefore(entries: readonly SetLogEntry[], track: string, date: string): number {
  return new Set(
    entries.filter((e) => e.track === track && e.date < date && loggedSets(e).length > 0).map((e) => e.date),
  ).size
}

/** Whether a set of the lift logged on `date` (YYYY-MM-DD) can be a record */
export function recordsOpen(entries: readonly SetLogEntry[], track: string, date: string = toLocalISODate()): boolean {
  return daysBefore(entries, track, date) >= RECORD_WARMUP_SESSIONS
}

export interface RecordEvent extends SetRecord {
  track: string
  exerciseName: string
  programId: string
  date: string
  weekNumber: number
  /** The run the record set was done in */
  runId: string
}

/** Every record set so far, replaying the log in order; newest first (none in a lift's first RECORD_WARMUP_SESSIONS days) */
export function listRecords(entries: readonly SetLogEntry[]): RecordEvent[] {
  const history = new Map<string, LoggedSet[]>()
  const days = new Map<string, Set<string>>()
  const events: RecordEvent[] = []
  for (const entry of chronological(entries)) {
    const sets = history.get(entry.track) ?? []
    const seen = days.get(entry.track) ?? new Set<string>()
    const loggedNow = loggedSets(entry)
    const open = seen.size - (seen.has(entry.date) ? 1 : 0) >= RECORD_WARMUP_SESSIONS
    for (const set of loggedNow) {
      const record = open ? detectRecord(sets, set) : null
      if (record) {
        events.push({
          ...record,
          track: entry.track,
          exerciseName: entry.exerciseName,
          programId: entry.programId,
          date: entry.date,
          weekNumber: entry.weekNumber,
          runId: entry.runId,
        })
      }
      sets.push(set)
    }
    if (loggedNow.length > 0) seen.add(entry.date)
    history.set(entry.track, sets)
    days.set(entry.track, seen)
  }
  return events.reverse()
}

/** "massimale stimato 107 kg" or "a 8 rep": what kind of record, in words */
export function describeRecord(record: Pick<SetRecord, 'kind' | 'set'>): string {
  return record.kind === 'max'
    ? `massimale stimato ${formatKg(Math.round(estimateOneRepMax(record.set) * 2) / 2)} kg`
    : `record a ${record.set.reps} rep`
}

/**
 * Double progression: last time every set closed the top of the coach's
 * range ("10–12" → 12) at the same kilos, so it's time for one step more.
 * The kilos to try, or null (no range, a set missing or under the top, mixed kilos).
 */
export function readyToGoUp(
  exercise: Pick<Exercise, 'repsTarget' | 'sets'>,
  last: readonly (LoggedSet | null)[] | undefined,
  step: number,
): { from: number; to: number } | null {
  const range = parseRepsRange(exercise.repsTarget)
  if (!range || !last || last.length < exercise.sets) return null
  const sets = last.slice(0, exercise.sets)
  if (sets.some((s) => !s || s.reps < range[1] || s.kg !== sets[0]!.kg)) return null
  const from = sets[0]!.kg
  return { from, to: Math.round((from + step) * 100) / 100 }
}

/** Sessions in a row at the same kilos, with the reps not going up, before a lift reads as stuck */
export const STALL_SESSIONS = 3

export interface Stall {
  kg: number
  /** Sessions in a row stuck at `kg` (STALL_SESSIONS or more) */
  sessions: number
  /** 10 % less on the lift's step: the kilos to climb back from */
  lighter: number
}

/**
 * A lift stuck: its latest sessions (`history`, newest first) all at the
 * same kilos on every set, every set of the card done, and the newest with
 * no more reps than the one STALL_SESSIONS back. Not when the card moved the
 * load in between (`planned`: the load it planned in an entry's week, the
 * coach is changing it), nor when every set reached the top of the range
 * (that's readyToGoUp).
 */
export function detectStall(
  exercise: Pick<Exercise, 'repsTarget' | 'sets'>,
  history: readonly SetLogEntry[],
  step: number,
  planned?: (entry: SetLogEntry) => number | undefined,
): Stall | null {
  const full = (entry: SetLogEntry): LoggedSet[] | null => {
    const sets = entry.sets.slice(0, exercise.sets)
    return sets.length === exercise.sets && sets.every((s) => s != null) ? (sets as LoggedSet[]) : null
  }
  const newest = history[0] && full(history[0])
  if (!newest) return null
  const kg = newest[0].kg
  if (!(kg > 0) || readyToGoUp(exercise, newest, step)) return null

  const run: { entry: SetLogEntry; reps: number }[] = []
  for (const entry of history) {
    const sets = full(entry)
    if (!sets || sets.some((s) => s.kg !== kg)) break
    if (planned && run.length > 0 && planned(entry) !== planned(run[0].entry)) break
    run.push({ entry, reps: sets.reduce((n, s) => n + s.reps, 0) })
  }
  if (run.length < STALL_SESSIONS || run[0].reps > run[STALL_SESSIONS - 1].reps) return null
  let sessions = STALL_SESSIONS
  while (sessions < run.length && run[0].reps <= run[sessions].reps) sessions++

  const down = Math.round(Math.round((kg * 0.9) / step) * step * 100) / 100
  const lighter = down < kg ? down : Math.round((kg - step) * 100) / 100
  return lighter > 0 ? { kg, sessions, lighter } : null
}
