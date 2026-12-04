import type { BenchmarkResults } from '../store/useBenchmarkStore'
import type { Climb, CompletedWorkout, TrainingProgram } from '../types'
import { formatKg, getResult, parseNumber } from './benchmarks'
import { maxGrade } from './climbGrades'
import { progressTotals } from './history'

/** Taps on "Picasass" that open the tour poster, and the time they must fit in */
export const SECRET_TAPS = 5
export const SECRET_WINDOW_MS = 2000

/**
 * One more tap on the secret word: the taps still inside the window, and
 * whether this one completes the count (then the count starts over).
 */
export function registerTap(
  taps: number[],
  now: number,
  count = SECRET_TAPS,
  windowMs = SECRET_WINDOW_MS,
): { taps: number[]; fired: boolean } {
  const recent = [...taps.filter((t) => now - t < windowMs), now]
  if (recent.length >= count) return { taps: [], fired: true }
  return { taps: recent, fired: false }
}

/** One line of the poster's "tour dates" */
export interface TourDate {
  value: string
  label: string
  /** A stamp beside the line ("Sold out") */
  stamp?: string
}

/** "31h 20′", "45′" */
export function formatTourHours(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}′`
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}′`
}

/** Highest Critical Force entered for any CR test of the program, in kg */
export function bestCriticalForce(
  program: TrainingProgram | null,
  programId: string,
  results: BenchmarkResults,
): number | null {
  const config = program?.benchmarks
  if (!config) return null
  let best: number | null = null
  for (const test of config.tests.filter((t) => t.id.startsWith('cr_'))) {
    for (const phase of config.phases) {
      const v = parseNumber(getResult(config, results, programId, phase.id, test.id))
      if (v != null && (best == null || v > best)) best = v
    }
  }
  return best
}

/**
 * The poster's tour dates, made of the user's own numbers: finished
 * sessions, time trained, hardest send, best CR. Lines without data are
 * left out; with no data at all the tour is still "to be announced".
 */
export function buildTourDates({
  workouts,
  climbs,
  criticalForceKg,
}: {
  workouts: CompletedWorkout[]
  climbs: Climb[]
  criticalForceKg: number | null
}): TourDate[] {
  const totals = progressTotals(workouts)
  const max = maxGrade(climbs)
  const sends = climbs.filter((c) => c.ascentType !== 'project').length
  const dates: TourDate[] = []
  if (totals.sessions > 0) {
    dates.push({ value: String(totals.sessions), label: totals.sessions === 1 ? 'Data in calendario' : 'Date in calendario', stamp: 'Sold out' })
  }
  if (totals.seconds > 0) dates.push({ value: formatTourHours(totals.seconds), label: 'Sul palco (trave inclusa)' })
  if (max) dates.push({ value: max, label: sends === 1 ? 'Headliner · 1 salita' : `Headliner · ${sends} salite` })
  if (criticalForceKg != null) dates.push({ value: `${formatKg(criticalForceKg)} kg`, label: 'Volume al massimo · CR' })
  if (dates.length === 0) dates.push({ value: '??', label: 'Date da annunciare' })
  return dates
}
