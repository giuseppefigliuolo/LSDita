/**
 * The "Inizia tra" countdown of the preview between exercises, as a total
 * length and a 0–1 progress. Lengthening it keeps the seconds already gone
 * and moves the end further away, so the bar and the label stay coherent.
 */
export interface AutoStartCountdown {
  /** Whole length of the countdown, in seconds */
  total: number
  /** Share already run, 0–1 */
  progress: number
}

/**
 * Where the countdown that began at `startedAt` and ends at `endsAt` stands at
 * `now` (all Date.now() milliseconds). The end is a fixed moment, so a page
 * that slept (screen off, another app) reads the real time left when it's back.
 */
export function autoStartAt(startedAt: number, endsAt: number, now: number): AutoStartCountdown {
  const total = Math.max(0, (endsAt - startedAt) / 1000)
  return { total, progress: total > 0 ? clamp01((now - startedAt) / 1000 / total) : 1 }
}

/** Seconds left, rounded up as the label shows them */
export function autoStartRemaining({ total, progress }: AutoStartCountdown): number {
  return Math.max(0, Math.ceil(total * (1 - clamp01(progress)) - 1e-9))
}

/** Adds `seconds` to the countdown: same seconds gone, later end */
export function extendAutoStart(
  countdown: AutoStartCountdown,
  seconds: number,
): AutoStartCountdown {
  const elapsed = countdown.total * clamp01(countdown.progress)
  const total = countdown.total + Math.max(0, seconds)
  return { total, progress: total > 0 ? elapsed / total : 0 }
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v))
}
