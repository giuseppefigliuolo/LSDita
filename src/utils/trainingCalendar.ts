import type { Climb, CompletedWorkout } from '../types'
import { gradeIndex, maxGrade } from './climbGrades'

/** Everything that happened on one calendar day */
export interface CalendarDay {
  /** "YYYY-MM-DD" */
  iso: string
  dayNum: number
  isToday: boolean
  isFuture: boolean
  /** Sessions of the day, earliest first */
  workouts: CompletedWorkout[]
  /** Climbs of the day, hardest first */
  climbs: Climb[]
  /** Hardest sent grade of the day (projects excluded), null when none */
  topGrade: string | null
}

export interface CalendarMonthSummary {
  /** Finished sessions */
  sessions: number
  /** Interrupted sessions */
  partial: number
  /** Days with at least one climb */
  climbDays: number
  /** Days with neither sessions nor climbs, from the first one ever logged up to today */
  restDays: number
}

export interface CalendarMonth {
  year: number
  /** 0-based, like Date */
  month: number
  /** Monday-first grid: null pads the days before the 1st and after the last */
  cells: (CalendarDay | null)[]
  summary: CalendarMonthSummary
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const romeFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Rome',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** "YYYY-MM-DD" of the instant in Italy, whatever the device's time zone */
export function romeISODate(date: Date): string {
  return romeFormatter.format(date)
}

/**
 * The day a session belongs to: its local `date` (the day it started), or,
 * for a record with a malformed one (a hand-edited backup), the day it was
 * completed in Italy. Null when neither can be read.
 */
export function workoutDate(w: CompletedWorkout): string | null {
  if (typeof w.date === 'string' && ISO_DATE.test(w.date)) return w.date
  const completed = new Date(w.completedAt)
  return Number.isNaN(completed.getTime()) ? null : romeISODate(completed)
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** Year and month `delta` months away (month is 0-based) */
export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + month + delta
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 }
}

/** Sessions and climbs by "YYYY-MM-DD" */
export function groupByDate(
  workouts: CompletedWorkout[],
  climbs: Climb[],
): Map<string, { workouts: CompletedWorkout[]; climbs: Climb[] }> {
  const byDate = new Map<string, { workouts: CompletedWorkout[]; climbs: Climb[] }>()
  const slot = (iso: string) => {
    let s = byDate.get(iso)
    if (!s) {
      s = { workouts: [], climbs: [] }
      byDate.set(iso, s)
    }
    return s
  }
  for (const w of workouts) {
    const iso = workoutDate(w)
    if (iso) slot(iso).workouts.push(w)
  }
  for (const c of climbs) {
    if (typeof c.date === 'string' && ISO_DATE.test(c.date)) slot(c.date).climbs.push(c)
  }
  for (const s of byDate.values()) {
    s.workouts.sort((a, b) => String(a.completedAt).localeCompare(String(b.completedAt)))
    s.climbs.sort((a, b) => gradeIndex(b.grade) - gradeIndex(a.grade))
  }
  return byDate
}

/**
 * The month grid of the training calendar, Monday first.
 * `today` is the local "YYYY-MM-DD" that counts as today.
 */
export function buildCalendarMonth(
  year: number,
  month: number,
  workouts: CompletedWorkout[],
  climbs: Climb[],
  today: string,
): CalendarMonth {
  const byDate = groupByDate(workouts, climbs)
  // Before the first session or climb ever logged the app wasn't in use: not rest
  let firstLogged: string | null = null
  for (const iso of byDate.keys()) if (firstLogged === null || iso < firstLogged) firstLogged = iso
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  // getDay(): 0 is Sunday; Monday first means Sunday is the 7th column
  const lead = (new Date(year, month, 1).getDay() + 6) % 7

  const cells: (CalendarDay | null)[] = Array.from({ length: lead }, () => null)
  const summary: CalendarMonthSummary = { sessions: 0, partial: 0, climbDays: 0, restDays: 0 }

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${pad(month + 1)}-${pad(d)}`
    const entry = byDate.get(iso)
    const dayWorkouts = entry?.workouts ?? []
    const dayClimbs = entry?.climbs ?? []
    const isFuture = iso > today

    for (const w of dayWorkouts) {
      if (w.partial) summary.partial++
      else summary.sessions++
    }
    if (dayClimbs.length > 0) summary.climbDays++
    const tracked = firstLogged !== null && iso >= firstLogged && !isFuture
    if (tracked && dayWorkouts.length === 0 && dayClimbs.length === 0) summary.restDays++

    cells.push({
      iso,
      dayNum: d,
      isToday: iso === today,
      isFuture,
      workouts: dayWorkouts,
      climbs: dayClimbs,
      topGrade: maxGrade(dayClimbs),
    })
  }

  while (cells.length % 7 !== 0) cells.push(null)
  return { year, month, cells, summary }
}
