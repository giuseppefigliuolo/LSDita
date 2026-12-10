import type { LoggedSet, SetLogEntry } from '../types'
import { estimateOneRepMax, loggedSets } from './setLog'

/** One session of a lift on its chart */
export interface ChartSession {
  entryId: string
  /** YYYY-MM-DD */
  date: string
  weekNumber: number
  /** The heaviest set: most kilos, then most reps */
  top: LoggedSet
  /** The session's best estimated one-rep max (Epley), to the half kilo */
  max: number
}

/** The lift's sessions oldest first, each with its heaviest set and its best estimated max */
export function liftChartSessions(history: readonly SetLogEntry[]): ChartSession[] {
  return [...history]
    .sort((a, b) => a.date.localeCompare(b.date) || Number(a.runId) - Number(b.runId))
    .flatMap((entry) => {
      const sets = loggedSets(entry)
      if (sets.length === 0) return []
      const top = sets.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a))
      const max = Math.max(...sets.map(estimateOneRepMax))
      return [{ entryId: entry.id, date: entry.date, weekNumber: entry.weekNumber, top, max: Math.round(max * 2) / 2 }]
    })
}

const STEPS = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100]

/**
 * Round kilos for the axis, from at or below `lo` to at or above `hi`, about
 * `count` of them: steps of 0,5 · 1 · 2 · 2,5 · 5 · 10 · 20 · 25 · 50 · 100.
 * A flat line (lo = hi) gets a step of room above and below.
 */
export function niceTicks(lo: number, hi: number, count = 4): number[] {
  const flat = hi - lo < 0.5
  const span = flat ? 5 : hi - lo
  const step = STEPS.find((s) => s >= span / (count - 1)) ?? 100
  // Kilos never go below 0 (bodyweight pull-ups log 0 of ballast)
  const start = Math.max(0, Math.floor((flat ? lo - step : lo) / step) * step)
  const end = Math.ceil((flat ? hi + step : hi) / step) * step
  const ticks: number[] = []
  for (let t = start; t <= end + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100)
  return ticks
}
