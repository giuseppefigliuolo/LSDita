import { calendarDaysBetween, parseLocalDate } from './dateUtils'

/**
 * Consecutive training run: one rest day between sessions doesn't break it,
 * two do. The same rule holds up to today: after yesterday's rest day the
 * run is still alive this morning (today can be the next session), after
 * two rest days it is over.
 */
export function computeStreak(dates: string[], now: Date = new Date()): number {
  const days = [...new Set(dates)].sort().reverse()
  if (days.length === 0) return 0

  const sinceLast = calendarDaysBetween(parseLocalDate(days[0]), now)
  if (sinceLast > 2) return 0

  let streak = 1
  for (let i = 1; i < days.length; i++) {
    const gap = calendarDaysBetween(parseLocalDate(days[i]), parseLocalDate(days[i - 1]))
    if (gap <= 2) streak++
    else break
  }
  return streak
}
