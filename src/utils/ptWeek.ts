import type { TrainingDay } from '../types'
import type { DayStatus } from './dayStatus'
import { calendarDaysBetween, getDayOfWeekIndex, parseLocalDate } from './dateUtils'

/** When the session comes: today, on a later day of the week, or on a day gone by without it */
export type NextWhen = 'today' | 'ahead' | 'missed'

export interface NextSession {
  index: number
  when: NextWhen
}

/**
 * The session the gym's Home offers next, null when the week is done.
 * - Sessions to do whenever you want (A, B, C): the first not done.
 * - A card by weekday: today's, else the next of the week still to come,
 *   else one missed earlier in the week. An optional session is offered up
 *   to its day, never as missed.
 *
 * The week is the program's (7 days from `startDate`, each weekday once);
 * Monday to Sunday without a start.
 */
export function nextPtSession(
  days: readonly TrainingDay[],
  statusOf: (day: TrainingDay) => DayStatus,
  today: string,
  startDate: string | null,
): NextSession | null {
  const todo = days.flatMap((day, index) => (statusOf(day) === 'done' ? [] : [{ day, index }]))
  if (todo.length === 0) return null
  if (days.some((d) => d.anytime || getDayOfWeekIndex(d.dayOfWeek) < 0)) return { index: todo[0].index, when: 'today' }

  const now = parseLocalDate(today)
  const weekday = (now.getDay() + 6) % 7
  // Days since the program week began: 0 on its first day
  const intoWeek = startDate ? ((calendarDaysBetween(parseLocalDate(startDate), now) % 7) + 7) % 7 : weekday
  // Days from today to the session, negative when its day has gone by
  const away = todo
    .map(({ day, index }) => {
      const offset = (getDayOfWeekIndex(day.dayOfWeek) - weekday + 7) % 7
      return { day, index, offset: offset < 7 - intoWeek ? offset : offset - 7 }
    })
    .sort((a, b) => a.offset - b.offset)

  const coming = away.find((s) => s.offset >= 0)
  if (coming) return { index: coming.index, when: coming.offset === 0 ? 'today' : 'ahead' }
  const missed = away.find((s) => !s.day.optional)
  return missed ? { index: missed.index, when: 'missed' } : null
}

/** Whether the week's sessions are all done, the optional ones aside */
export function isWeekDone(days: readonly TrainingDay[], statusOf: (day: TrainingDay) => DayStatus): boolean {
  const required = days.filter((d) => !d.optional)
  return required.length > 0 && required.every((d) => statusOf(d) === 'done')
}
