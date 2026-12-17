import type { Climb, CompletedWorkout } from '../types'
import { maxGrade } from './climbGrades'

/**
 * "Un anno di LSDita": on the day the first finished session turns one (two,
 * three…) years old, the app throws a party with the year's numbers. Once
 * per anniversary: the years already celebrated are kept in storage.
 */

export const ANNIVERSARY_KEY = 'LSDita-anniversary'

/** The party's numbers */
export interface Anniversary {
  /** Years since the first finished session: 1, 2… */
  years: number
  /** Day of the first finished session (YYYY-MM-DD) */
  firstDate: string
  /** Finished sessions in the year that ends today, today left out */
  sessions: number
  /** Hardest send in the logbook, if any */
  max: string | null
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/

/** Day of the first finished session (an interrupted run doesn't count), or null */
export function firstSessionDate(workouts: readonly CompletedWorkout[]): string | null {
  let first: string | null = null
  for (const w of workouts) {
    if (w.partial || !ISO_DAY.test(w.date)) continue
    if (first == null || w.date < first) first = w.date
  }
  return first
}

/**
 * The first session's day in `year`: 29 February is kept on the 28th in a
 * year without it.
 */
export function anniversaryDay(firstDate: string, year: number): string {
  const [, , m, d] = ISO_DAY.exec(firstDate)!.map(Number)
  const lastDay = new Date(year, m, 0).getDate()
  return `${year}-${String(m).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`
}

/** Years since `firstDate` when `today` is one of its anniversaries, else null */
export function anniversaryYears(firstDate: string, today: string): number | null {
  if (!ISO_DAY.test(firstDate) || !ISO_DAY.test(today)) return null
  const year = Number(today.slice(0, 4))
  const years = year - Number(firstDate.slice(0, 4))
  return years >= 1 && anniversaryDay(firstDate, year) === today ? years : null
}

/**
 * The party due today, or null: today is an anniversary of the first
 * finished session, and one not celebrated yet (`celebrated` is the last
 * number of years celebrated).
 */
export function anniversaryDue({
  workouts,
  climbs,
  today,
  celebrated,
}: {
  workouts: readonly CompletedWorkout[]
  climbs: Climb[]
  today: string
  celebrated: number
}): Anniversary | null {
  const firstDate = firstSessionDate(workouts)
  if (!firstDate) return null
  const years = anniversaryYears(firstDate, today)
  if (years == null || years <= celebrated) return null
  // The year that ends today: from the last anniversary (or the first session) up to yesterday
  const from = anniversaryDay(firstDate, Number(today.slice(0, 4)) - 1)
  const sessions = workouts.filter((w) => !w.partial && w.date >= from && w.date < today).length
  return { years, firstDate, sessions, max: maxGrade(climbs) }
}

/** The last number of years celebrated, 0 when none */
export function readCelebratedYears(): number {
  try {
    const years = Number(JSON.parse(localStorage.getItem(ANNIVERSARY_KEY) ?? '{}').years)
    return Number.isInteger(years) && years > 0 ? years : 0
  } catch {
    return 0
  }
}

export function saveCelebratedYears(years: number) {
  try {
    localStorage.setItem(ANNIVERSARY_KEY, JSON.stringify({ years }))
  } catch {
    // Without storage the party may come back on a reload today: harmless
  }
}
