import type { CompletedWorkout } from '../types'
import { formatPrimes, isInWeekOf } from './dateUtils'

/**
 * Seconds hung this week ("Appeso" on Home): the sessions finished in the
 * local Monday–Sunday week of `now`. Interrupted sessions don't count, like
 * in "Completati"; sessions saved before 1.19.0 have no hang time and add 0.
 */
export function hangSecondsThisWeek(workouts: readonly CompletedWorkout[], now: Date = new Date()): number {
  let total = 0
  for (const w of workouts) {
    if (w.partial || !isInWeekOf(w.date, now)) continue
    const seconds = w.hangSeconds
    if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0) total += seconds
  }
  return Math.round(total)
}

/** Like the end-of-session tile ("12′30″", "45″"), but a week with nothing hung reads "0′" */
export function formatWeekHang(seconds: number): string {
  return seconds > 0 ? formatPrimes(seconds) : '0′'
}
