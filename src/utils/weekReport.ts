import type { BodyEntry, CompletedWorkout, LoggedSet, SetLogEntry } from '../types'
import { formatKg } from './benchmarks'
import { calendarDaysBetween, parseLocalDate, toLocalISODate } from './dateUtils'
import { estimateOneRepMax, listRecords, loggedSets, type RecordEvent } from './setLog'

/** How a lift went this week against last week */
export interface LiftWeek {
  track: string
  name: string
  /** This week's best set (by estimated max) */
  best: LoggedSet
  /** Last week's best set, null when the lift wasn't done last week */
  previous: LoggedSet | null
  change: WeekChange
}

export interface WeekChange {
  /** "+2,5 kg", "−1 rep", "=", "nuovo" */
  label: string
  tone: 'up' | 'down' | 'same' | 'new'
}

/** The "Condividi settimana" summary: one Monday–Sunday week */
export interface WeekReport {
  /** Monday and Sunday, YYYY-MM-DD */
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

/** Monday of the local calendar week of `now`, and the Monday before it */
function weekBounds(now: Date) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)
  const previousMonday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7)
  return { monday, sunday, previousMonday }
}

/** Days from `from` to the date: 0–6 is that week */
const offset = (from: Date, iso: string) => calendarDaysBetween(from, parseLocalDate(iso))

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
 * The week of `now` (Monday to Sunday) for the coach: finished sessions out
 * of the planned ones, each lift's best set and its change from last week,
 * the records set, and the bodyweight change.
 */
export function buildWeekReport({
  entries,
  workouts,
  body,
  sessionsPlanned,
  now = new Date(),
}: {
  entries: readonly SetLogEntry[]
  workouts: readonly CompletedWorkout[]
  body: readonly BodyEntry[]
  sessionsPlanned: number
  now?: Date
}): WeekReport {
  const { monday, sunday, previousMonday } = weekBounds(now)
  const inWeek = (iso: string) => {
    const d = offset(monday, iso)
    return d >= 0 && d < 7
  }
  const inLastWeek = (iso: string) => {
    const d = offset(previousMonday, iso)
    return d >= 0 && d < 7
  }

  const sessionsDone = workouts.filter((w) => !w.partial && inWeek(w.date)).length

  const thisWeek = [...entries]
    .filter((e) => inWeek(e.date) && loggedSets(e).length > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || Number(a.runId) - Number(b.runId))
  const tracks = [...new Set(thisWeek.map((e) => e.track))]
  const lifts = tracks.map((track): LiftWeek => {
    const mine = thisWeek.filter((e) => e.track === track)
    const best = bestOf(mine)!
    const previous = bestOf(entries.filter((e) => e.track === track && inLastWeek(e.date)))
    return { track, name: mine[mine.length - 1].exerciseName, best, previous, change: describeChange(previous, best) }
  })

  const records = listRecords(entries).filter((r) => inWeek(r.date))

  const weights = body
    .filter((b): b is BodyEntry & { weightKg: number } => typeof b.weightKg === 'number')
    .sort((a, b) => a.date.localeCompare(b.date))
  const current = weights.filter((b) => inWeek(b.date)).pop()
  const before = weights.filter((b) => offset(monday, b.date) < 0).pop()
  const bodyweight = current
    ? {
        kg: current.weightKg,
        changeKg: before ? Math.round((current.weightKg - before.weightKg) * 10) / 10 : null,
      }
    : null

  return {
    start: toLocalISODate(monday),
    end: toLocalISODate(sunday),
    sessionsDone,
    sessionsPlanned,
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
