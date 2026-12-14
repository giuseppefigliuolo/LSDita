import type {
  BenchmarkConfig,
  BenchmarkPhase,
  BenchmarkTest,
  Exercise,
  ExerciseLoad,
  ResolvedLoad,
  TrainingProgram,
} from '../types'
import type { BenchmarkResults } from '../store/useBenchmarkStore'

export function parseNumber(raw: string | undefined): number | null {
  if (!raw) return null
  const n = Number(raw.replace(',', '.').trim())
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Italian decimal format, at most one decimal: 57.5 → "57,5", 66 → "66" */
export function formatKg(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace('.', ',')
}

/**
 * Kilos of a hangboard load, to the quarter kilo: the 1,25 kg plates on the
 * belt are shown as they are ("3,75"), where formatKg would round to "3,8"
 */
export function formatLoadKg(n: number): string {
  return (Math.round(n * 100) / 100).toString().replace('.', ',')
}

export function roundToHalf(n: number): number {
  return Math.round(n * 2) / 2
}

/** Stored value when the user has touched the field, otherwise the program's pre-filled one */
export function getResult(
  config: BenchmarkConfig,
  results: BenchmarkResults,
  programId: string,
  phaseId: string,
  testId: string,
): string {
  const stored = results[programId]?.[phaseId]
  if (stored && testId in stored) return stored[testId]
  return config.tests.find((t) => t.id === testId)?.initial?.[phaseId] ?? ''
}

/** Most recent phase with a numeric result for the test */
export function getLatestResult(
  config: BenchmarkConfig,
  results: BenchmarkResults,
  programId: string,
  testId: string,
): { value: number; phase: BenchmarkPhase } | null {
  for (let i = config.phases.length - 1; i >= 0; i--) {
    const phase = config.phases[i]
    const value = parseNumber(getResult(config, results, programId, phase.id, testId))
    if (value != null) return { value, phase }
  }
  return null
}

export type Trend = 'better' | 'worse' | 'same'

export interface TestProgress {
  /** Every phase in order, with what was entered there ('' when empty) */
  steps: { phase: BenchmarkPhase; value: string }[]
  /**
   * Change between the two latest phases with a number, in the test's unit;
   * null for free-text tests or with fewer than two numbers
   */
  delta: { from: BenchmarkPhase; to: BenchmarkPhase; diff: number; trend: Trend } | null
}

/**
 * A test across the phases (Settimana 0 → Scarico → Ultima settimana) and
 * whether its latest result beats the one before. Higher is better unless the
 * test says `lowerIsBetter`.
 */
export function getTestProgress(
  config: BenchmarkConfig,
  results: BenchmarkResults,
  programId: string,
  test: BenchmarkTest,
): TestProgress {
  const steps = config.phases.map((phase) => ({
    phase,
    value: getResult(config, results, programId, phase.id, test.id).trim(),
  }))
  if (!test.unit) return { steps, delta: null }

  const numbers = steps.flatMap(({ phase, value }) => {
    const n = parseNumber(value)
    return n == null ? [] : [{ phase, n }]
  })
  if (numbers.length < 2) return { steps, delta: null }

  const [before, latest] = numbers.slice(-2)
  // Rounded like the values are shown, so 72,5 → 72,5 reads as equal, not as a float crumb
  const diff = Math.round((latest.n - before.n) * 10) / 10
  const gained = test.lowerIsBetter ? -diff : diff
  return {
    steps,
    delta: {
      from: before.phase,
      to: latest.phase,
      diff,
      trend: gained > 0 ? 'better' : gained < 0 ? 'worse' : 'same',
    },
  }
}

/** Signed change in Italian format with a real minus: "+5", "−2,5", "0" */
export function formatDelta(diff: number): string {
  if (diff === 0) return '0'
  return `${diff > 0 ? '+' : '−'}${formatKg(Math.abs(diff))}`
}

export type { ResolvedLoad }

export function resolveLoad(
  load: ExerciseLoad,
  config: BenchmarkConfig,
  results: BenchmarkResults,
  programId: string,
  bodyweight: number,
): ResolvedLoad {
  const test = config.tests.find((t) => t.id === load.test)
  const latest = getLatestResult(config, results, programId, load.test)
  const total = latest ? roundToHalf((latest.value * load.percent) / 100) : null
  return {
    testLabel: test?.label ?? load.test,
    percent: load.percent,
    reference: latest?.value ?? null,
    total,
    offload: total != null ? roundToHalf(bodyweight - total) : null,
  }
}

export function describeOffload(offload: number): string {
  if (offload > 0) return `togli ${formatLoadKg(offload)} kg`
  if (offload < 0) return `zavorra +${formatLoadKg(-offload)} kg`
  return 'peso corporeo'
}

export function formatResolvedLoad(r: ResolvedLoad): string {
  if (r.total == null || r.offload == null) {
    return `${r.percent}% del CR · inserisci il CR nei Test`
  }
  return `${formatLoadKg(r.total)} kg tot · ${describeOffload(r.offload)}`
}

export function getBodyweight(config: BenchmarkConfig, stored: number | null): number {
  return stored ?? config.bodyweightKg
}

/**
 * Fills `weight` (text) and `resolvedLoad` (numbers) of exercises that declare
 * a `load`, using the current benchmark results. Exercises without a load lose
 * any stale `resolvedLoad` (an edited day saved before its load was replaced).
 */
export function resolveProgramLoads(
  programId: string,
  program: TrainingProgram,
  results: BenchmarkResults,
  storedBodyweight: number | null,
): TrainingProgram {
  const config = program.benchmarks
  if (!config) return program
  const bodyweight = getBodyweight(config, storedBodyweight)

  const resolveExercise = (ex: Exercise): Exercise => {
    if (!ex.load) {
      if (!('resolvedLoad' in ex)) return ex
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { resolvedLoad, ...rest } = ex
      return rest
    }
    const resolvedLoad = resolveLoad(ex.load, config, results, programId, bodyweight)
    return { ...ex, weight: formatResolvedLoad(resolvedLoad), resolvedLoad }
  }

  return {
    ...program,
    weeks: program.weeks.map((week) => ({
      ...week,
      days: week.days.map((day) =>
        day.exercises.some((ex) => ex.load || 'resolvedLoad' in ex)
          ? { ...day, exercises: day.exercises.map(resolveExercise) }
          : day,
      ),
    })),
  }
}

/** Distinct loads of the exercises in a list, in order of appearance */
export function getDistinctLoads(exercises: Exercise[]): ExerciseLoad[] {
  const seen = new Set<string>()
  const loads: ExerciseLoad[] = []
  for (const ex of exercises) {
    if (!ex.load) continue
    const key = `${ex.load.test}:${ex.load.percent}`
    if (seen.has(key)) continue
    seen.add(key)
    loads.push(ex.load)
  }
  return loads
}
