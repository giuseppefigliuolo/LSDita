import type { RestClock } from '../types'

export type { RestClock }

export const DEFAULT_REST_CLOCK: RestClock = 'minutes'

export function isRestClock(v: unknown): v is RestClock {
  return v === 'minutes' || v === 'seconds'
}

/**
 * Whether a rest of `total` seconds counts down as minutes and seconds.
 * Only rests of a minute or more: the few seconds between two reps of a
 * repeater stay a plain number ("3", not "0:03"). It goes by the rest's
 * length, not by what is left, so the clock doesn't change look at 59.
 */
export function restInMinutes(total: number, mode: RestClock): boolean {
  return mode === 'minutes' && total >= 60
}

/** "2:30", "0:45": whole seconds left, rounded up as the timer does */
export function formatMinutes(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`
}

/** The time left of a rest: "2:30" or "150", see restInMinutes */
export function formatRest(remaining: number, total: number, mode: RestClock): string {
  return restInMinutes(total, mode)
    ? formatMinutes(remaining)
    : String(Math.max(0, Math.ceil(remaining)))
}

/** The time left said by a screen reader: "2 minuti e 30 secondi", "1 minuto", "45 secondi" */
export function spokenRest(remaining: number, total: number, mode: RestClock): string {
  const s = Math.max(0, Math.ceil(remaining))
  if (!restInMinutes(total, mode) || s < 60) return `${s} secondi`
  const m = Math.floor(s / 60)
  const r = s % 60
  const min = m === 1 ? '1 minuto' : `${m} minuti`
  return r === 0 ? min : `${min} e ${r} ${r === 1 ? 'secondo' : 'secondi'}`
}

/**
 * The "Inizia tra" countdown before the next exercise: "2:30" in minutes
 * (under a minute "45s"), "150s" in seconds.
 */
export function formatStartCountdown(seconds: number, mode: RestClock): string {
  const s = Math.max(0, Math.ceil(seconds))
  return mode === 'minutes' && s >= 60 ? formatMinutes(s) : `${s}s`
}
