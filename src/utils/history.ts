import type { CompletedWorkout, TrainingDay, TrainingProgram } from '../types'
import { formatDayMonthIT, parseLocalDate } from './dateUtils'
import { isRunOfDay } from './dayStatus'
import { findProgramWeek, getWeekDateRange } from './programUtils'
import { workoutDate } from './trainingCalendar'

/** One week of the Progressi "Storico": its sessions, newest first */
export interface HistoryWeek {
  weekNumber: number
  /** The program's name for the week ("Scarico 2 · Consolidamento"), when it has one */
  theme: string | null
  /** "12–18 ott", for programs with a fixed calendar */
  dateRange: string | null
  /**
   * Sessions the program plans that week (its `daily` day, repeated on most
   * days, isn't one); null when the active program has no such week.
   */
  planned: number | null
  /** Planned sessions with at least one finished run that week */
  done: number
  /** Every saved run of the week, finished or interrupted, newest first */
  workouts: CompletedWorkout[]
}

const newestFirst = (a: CompletedWorkout, b: CompletedWorkout) =>
  new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()

/**
 * Saved sessions grouped by plan week, the week with the latest session
 * first (records don't store their program, so a program switched mid-way
 * still lands under its own week numbers). `program` is the active one: it
 * gives each week its theme, dates and planned sessions.
 */
export function groupHistoryByWeek(
  workouts: CompletedWorkout[],
  program: TrainingProgram | null,
): HistoryWeek[] {
  const byWeek = new Map<number, CompletedWorkout[]>()
  for (const w of [...workouts].sort(newestFirst)) {
    const list = byWeek.get(w.weekNumber)
    if (list) list.push(w)
    else byWeek.set(w.weekNumber, [w])
  }

  return [...byWeek.entries()].map(([weekNumber, list]) => {
    const week = program ? findProgramWeek(program, weekNumber) : undefined
    const finished = list.filter((w) => !w.partial)
    const isDone = (d: TrainingDay) => finished.some((w) => isRunOfDay(w, weekNumber, d))
    // An optional session counts only once done: without it the week is still complete
    const plannedDays = week?.days.filter((d) => !d.daily && (!d.optional || isDone(d))) ?? []
    return {
      weekNumber,
      theme: week?.theme ?? null,
      dateRange: week && program ? getWeekDateRange(program, weekNumber) : null,
      planned: week ? plannedDays.length : null,
      done: plannedDays.filter(isDone).length,
      workouts: list,
    }
  })
}

export interface ProgressTotals {
  sessions: number
  seconds: number
  exercises: number
}

/**
 * The Progressi totals. One rule for all three: only finished sessions
 * count, as "Allenamenti" always did. An interrupted session stays in the
 * Storico and the calendar, but its time and exercises aren't added up.
 */
export function progressTotals(workouts: CompletedWorkout[]): ProgressTotals {
  const finished = workouts.filter((w) => !w.partial)
  return {
    sessions: finished.length,
    seconds: finished.reduce((sum, w) => sum + w.durationSeconds, 0),
    exercises: finished.reduce((sum, w) => sum + w.exercisesCompleted, 0),
  }
}

/** How many weeks the Storico shows before "Mostra tutto" */
export const HISTORY_OPEN_WEEKS = 2

const WEEKDAYS_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']

/** "lun 30 nov": the day of a session in the Storico ('' when unreadable) */
export function historyDayLabel(w: CompletedWorkout): string {
  const iso = workoutDate(w)
  if (!iso) return ''
  const date = parseLocalDate(iso)
  return `${WEEKDAYS_SHORT[date.getDay()]} ${formatDayMonthIT(date)}`
}
