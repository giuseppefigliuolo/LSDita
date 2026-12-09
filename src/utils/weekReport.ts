import type { BodyEntry, CompletedWorkout, LoggedSet, SetLogEntry, TrainingDay } from '../types'
import { formatKg } from './benchmarks'
import { parseLocalDate, toLocalISODate } from './dateUtils'
import { getDayStatus } from './dayStatus'
import { estimateOneRepMax, listRecords, loggedSets, type RecordEvent } from './setLog'

/** How a lift went this week against the last time */
export interface LiftWeek {
  track: string
  name: string
  /** This week's best set (by estimated max) */
  best: LoggedSet
  /** Last week's best set, else the lift's latest session before; null the first time ever */
  previous: LoggedSet | null
  change: WeekChange
}

export interface WeekChange {
  /** "+2,5 kg", "−1 rep", "=", "nuovo" */
  label: string
  tone: 'up' | 'down' | 'same' | 'new'
}

/** The "Condividi settimana" summary: one week of the program */
export interface WeekReport {
  weekNumber: number
  /** First and last day of the week, YYYY-MM-DD */
  start: string
  end: string
  sessionsDone: number
  sessionsPlanned: number
  /** Lifts done this week, in the order they were first done */
  lifts: LiftWeek[]
  /** Records set this week, newest first */
  records: RecordEvent[]
  /** Latest weight of the week and its change from the last one before; null with no weight this week */
  bodyweight: { kg: number; changeKg: number | null } | null
}

/** Oldest first: by date, then by run start */
const chronological = (entries: readonly SetLogEntry[]) =>
  [...entries].sort((a, b) => a.date.localeCompare(b.date) || Number(a.runId) - Number(b.runId))

function addDays(iso: string, days: number): string {
  const d = parseLocalDate(iso)
  d.setDate(d.getDate() + days)
  return toLocalISODate(d)
}

/** Monday of the local calendar week of the day */
function mondayOf(day: Date): string {
  return toLocalISODate(new Date(day.getFullYear(), day.getMonth(), day.getDate() - ((day.getDay() + 6) % 7)))
}

function bestOf(entries: SetLogEntry[]): LoggedSet | null {
  let best: LoggedSet | null = null
  for (const set of entries.flatMap(loggedSets)) {
    if (!best || estimateOneRepMax(set) > estimateOneRepMax(best)) best = set
  }
  return best
}

/** This week's best set against last week's: kilos first, then reps */
export function describeChange(previous: LoggedSet | null, best: LoggedSet): WeekChange {
  if (!previous) return { label: 'nuovo', tone: 'new' }
  const kg = Math.round((best.kg - previous.kg) * 100) / 100
  if (kg !== 0) return { label: `${kg > 0 ? '+' : '−'}${formatKg(Math.abs(kg))} kg`, tone: kg > 0 ? 'up' : 'down' }
  const reps = best.reps - previous.reps
  if (reps !== 0) return { label: `${reps > 0 ? '+' : '−'}${Math.abs(reps)} rep`, tone: reps > 0 ? 'up' : 'down' }
  return { label: '=', tone: 'same' }
}

/**
 * Week `weekNumber` of the program for the coach, the same week the app calls
 * "Settimana N" and closes with "Settimana completata!": its sessions done out
 * of the planned ones, each lift's best set against the week before (or the
 * last time it was done, after a week off), the records, the bodyweight.
 *
 * The days run from the program's start (`startDate` + 7 × (N − 1), as long
 * as the week follows the start date); without one, Monday to Sunday of the
 * week's first session.
 */
export function buildWeekReport({
  entries,
  workouts,
  body,
  programId,
  weekNumber,
  days,
  startDate,
  now = new Date(),
}: {
  entries: readonly SetLogEntry[]
  workouts: readonly CompletedWorkout[]
  body: readonly BodyEntry[]
  programId: string
  weekNumber: number
  /** The week's sessions (A, B, C…) */
  days: readonly Pick<TrainingDay, 'dayOfWeek' | 'type' | 'daily'>[]
  /** Day week 1 began, when the weeks are counted from it */
  startDate: string | null
  now?: Date
}): WeekReport {
  const inThisWeek = (e: SetLogEntry) => e.programId === programId && e.weekNumber === weekNumber
  const thisWeek = chronological(entries.filter((e) => inThisWeek(e) && loggedSets(e).length > 0))

  const start = startDate
    ? addDays(startDate, 7 * (weekNumber - 1))
    : mondayOf(thisWeek[0] ? parseLocalDate(thisWeek[0].date) : now)
  const end = addDays(start, 6)

  const today = toLocalISODate(now)
  const sessionsDone = days.filter((d) => getDayStatus([...workouts], weekNumber, d, today) === 'done').length

  const tracks = [...new Set(thisWeek.map((e) => e.track))]
  const lifts = tracks.map((track): LiftWeek => {
    const mine = thisWeek.filter((e) => e.track === track)
    const best = bestOf(mine)!
    const earlier = chronological(
      entries.filter((e) => e.track === track && !inThisWeek(e) && loggedSets(e).length > 0),
    )
    const lastWeek = earlier.filter((e) => e.programId === programId && e.weekNumber === weekNumber - 1)
    // After a week off: the latest session before this week's first one
    const first = mine[0]
    const latestBefore = earlier
      .filter((e) => e.date < first.date || (e.date === first.date && Number(e.runId) < Number(first.runId)))
      .slice(-1)
    const previous = bestOf(lastWeek.length > 0 ? lastWeek : latestBefore)
    return { track, name: mine[mine.length - 1].exerciseName, best, previous, change: describeChange(previous, best) }
  })

  const records = listRecords(entries).filter((r) => r.programId === programId && r.weekNumber === weekNumber)

  const weights = body
    .filter((b): b is BodyEntry & { weightKg: number } => typeof b.weightKg === 'number')
    .sort((a, b) => a.date.localeCompare(b.date))
  const current = weights.filter((b) => b.date >= start && b.date <= end).pop()
  const before = weights.filter((b) => b.date < start).pop()
  const bodyweight = current
    ? {
        kg: current.weightKg,
        changeKg: before ? Math.round((current.weightKg - before.weightKg) * 10) / 10 : null,
      }
    : null

  return {
    weekNumber,
    start,
    end,
    sessionsDone,
    sessionsPlanned: days.length,
    lifts,
    records,
    bodyweight,
  }
}

const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

/** "7–13 dic", "28 dic – 3 gen" */
export function formatWeekRange(start: string, end: string): string {
  const a = parseLocalDate(start)
  const b = parseLocalDate(end)
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()} ${MONTHS_SHORT[b.getMonth()]}`
  return `${a.getDate()} ${MONTHS_SHORT[a.getMonth()]} – ${b.getDate()} ${MONTHS_SHORT[b.getMonth()]}`
}

/** "+0,8 kg", "−1,2 kg", "=" */
export function formatKgChange(kg: number): string {
  if (kg === 0) return '='
  return `${kg > 0 ? '+' : '−'}${formatKg(Math.abs(kg))} kg`
}
