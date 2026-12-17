import type { BenchmarkTest, Climb, CompletedWorkout, DayType, LoggedSet, ProgramId, SetLogEntry, TrainingProgram } from '../types'
import type { BenchmarkResults } from '../store/useBenchmarkStore'
import { isPtProgram } from '../store/useSettingsStore'
import { isGymWorkout } from '../hooks/useModeWorkouts'
import { formatKg, formatLoadKg, getResult, parseNumber, type Trend } from './benchmarks'
import { gradeIndex, maxGrade } from './climbGrades'
import { parseLocalDate, toLocalISODate } from './dateUtils'
import { hangHistories, roundAdjust } from './hangLoad'
import { loggedSets, sortEntries, topSet } from './setLog'
import { kgText } from './plates'
import { liftSetText } from './liftWarmup'
import { findLift } from './programUtils'

/** A test from its first result to its last one */
export interface ReportTest {
  id: string
  label: string
  unit?: string
  /** "Sett. 0", "Finale" */
  fromLabel: string
  toLabel: string
  from: string
  to: string
  /** Change in the test's unit; null for free-text tests or a single result */
  diff: number | null
  trend: Trend | null
}

/** A lift, a hangboard grip: where it started and where it got */
export interface ReportStep {
  name: string
  from: string
  to: string
  /** "+4 kg", "+2 rep", "=": from the first session to the best one */
  change: string
  trend: Trend
}

export interface ProgramReport {
  programName: string
  /** First and last day, YYYY-MM-DD */
  start: string
  end: string
  /** Past the last day */
  finished: boolean
  sessions: number
  /** Minutes on the hangboard (the "Appeso" of every session) */
  hangMinutes: number
  tests: ReportTest[]
  lifts: ReportStep[]
  hangs: ReportStep[]
  climbs: {
    count: number
    /** Hardest send in the program's weeks */
    max: string | null
    /** Hardest send before them */
    maxBefore: string | null
  }
  next: string[]
}

/** The program's days: from its start (fixed, or the user's) for all its weeks */
export function programPeriod(program: TrainingProgram, userStart: string | null): { start: string; end: string } | null {
  const start = program.startDate ?? userStart
  if (!start) return null
  const end = parseLocalDate(start)
  end.setDate(end.getDate() + program.durationWeeks * 7 - 1)
  return { start, end: toLocalISODate(end) }
}

/**
 * The program's sessions. One saved before 1.28.0 has no program: it counts
 * by its date, unless it's the gym's in a climbing program (a `weights` day)
 * or a kind of day the program doesn't have (a travel `power_endurance` in
 * the Lead weeks).
 */
function programWorkouts(
  workouts: readonly CompletedWorkout[],
  program: TrainingProgram,
  period: { start: string; end: string },
): CompletedWorkout[] {
  const gym = isPtProgram(program.id as ProgramId)
  const dayTypes = new Set<DayType>(program.weeks.flatMap((w) => w.days.map((d) => d.type)))
  return workouts.filter((w) =>
    w.programId
      ? w.programId === program.id
      : w.date >= period.start && w.date <= period.end && isGymWorkout(w) === gym && dayTypes.has(w.dayType),
  )
}

function trendOf(diff: number, lowerIsBetter = false): Trend {
  const gained = lowerIsBetter ? -diff : diff
  return gained > 0 ? 'better' : gained < 0 ? 'worse' : 'same'
}

/** Every test with two results or more (one for a free-text test, e.g. the fall ladder): the first against the last */
export function reportTests(program: TrainingProgram, results: BenchmarkResults): ReportTest[] {
  const config = program.benchmarks
  if (!config) return []
  const out: ReportTest[] = []
  for (const test of config.tests as BenchmarkTest[]) {
    const filled = config.phases
      .map((phase) => ({ phase, value: getResult(config, results, program.id, phase.id, test.id).trim() }))
      .filter((s) => s.value !== '' && (!test.unit || parseNumber(s.value) != null))
    if (filled.length === 0 || (test.unit && filled.length < 2)) continue
    const first = filled[0]
    const last = filled[filled.length - 1]
    const diff = test.unit ? Math.round((parseNumber(last.value)! - parseNumber(first.value)!) * 10) / 10 : null
    out.push({
      id: test.id,
      label: test.label,
      unit: test.unit,
      fromLabel: first.phase.shortLabel ?? first.phase.label,
      toLabel: last.phase.shortLabel ?? last.phase.label,
      from: test.unit ? formatKg(parseNumber(first.value)!) : first.value,
      to: test.unit ? formatKg(parseNumber(last.value)!) : last.value,
      diff,
      trend: diff == null || filled.length < 2 ? null : trendOf(diff, test.lowerIsBetter),
    })
  }
  return out
}

/** "+4 kg", or the reps when the kilos stayed: "+2 rep", "=" */
function liftChange(from: LoggedSet, to: LoggedSet): { change: string; trend: Trend } {
  const kg = Math.round((to.kg - from.kg) * 100) / 100
  if (kg !== 0) return { change: `${kg > 0 ? '+' : '−'}${kgText(Math.abs(kg))} kg`, trend: trendOf(kg) }
  const reps = to.reps - from.reps
  if (reps !== 0) return { change: `${reps > 0 ? '+' : '−'}${Math.abs(reps)} rep`, trend: trendOf(reps) }
  return { change: '=', trend: 'same' }
}

/**
 * The program's lifts done in two sessions or more: the first session's top
 * set against the best one since (not the last: an easier week at the end,
 * a deload or a sore finger, is not a step back)
 */
export function reportLifts(entries: readonly SetLogEntry[], program: TrainingProgram): ReportStep[] {
  const byTrack = new Map<string, SetLogEntry[]>()
  // Oldest first
  for (const e of [...sortEntries(entries.filter((e) => e.programId === program.id))].reverse()) {
    if (loggedSets(e).length === 0) continue
    byTrack.set(e.track, [...(byTrack.get(e.track) ?? []), e])
  }
  const out: ReportStep[] = []
  for (const [track, sessions] of byTrack) {
    if (sessions.length < 2) continue
    const from = topSet([sessions[0]])!
    const to = topSet(sessions.slice(1))!
    const lift = findLift(program, track) ?? {}
    const setText = (set: LoggedSet) => liftSetText(lift, set.kg, set.reps)
    out.push({ name: sessions[sessions.length - 1].exerciseName, from: setText(from), to: setText(to), ...liftChange(from, to) })
  }
  return out
}

/** The hangboard grips done in two sessions or more: the first total against the heaviest since */
export function reportHangs(workouts: readonly CompletedWorkout[]): ReportStep[] {
  return hangHistories(workouts)
    .filter((h) => h.sessions.length >= 2)
    .map((h) => {
      const from = h.sessions[0].total
      const to = Math.max(...h.sessions.slice(1).map((s) => s.total))
      const diff = roundAdjust(to - from)
      return {
        name: h.name,
        from: `${formatLoadKg(from)} kg`,
        to: `${formatLoadKg(to)} kg`,
        change: diff === 0 ? '=' : `${diff > 0 ? '+' : '−'}${formatLoadKg(Math.abs(diff))} kg`,
        trend: trendOf(diff),
      }
    })
}

/**
 * "Bilancio": the program from its first day to its last (or today), the
 * tests from the first result to the last, each lift and hangboard grip from
 * its first session to its last, the climbs of those weeks and what to pick up next.
 */
export function buildProgramReport({
  program,
  userStart,
  results,
  workouts,
  entries,
  climbs,
  today = toLocalISODate(),
}: {
  program: TrainingProgram
  userStart: string | null
  results: BenchmarkResults
  workouts: readonly CompletedWorkout[]
  entries: readonly SetLogEntry[]
  climbs: readonly Climb[]
  today?: string
}): ProgramReport | null {
  const period = programPeriod(program, userStart)
  if (!period) return null
  const { start, end } = period
  const inProgram = (date: string) => date >= start && date <= end
  const mine = programWorkouts(workouts, program, period)
  const climbsIn = climbs.filter((c) => inProgram(c.date))
  const before = climbs.filter((c) => c.date < start)
  return {
    programName: program.name,
    start,
    end,
    finished: today > end,
    sessions: mine.length,
    hangMinutes: Math.round(mine.reduce((s, w) => s + (w.hangSeconds ?? 0), 0) / 60),
    tests: reportTests(program, results),
    lifts: reportLifts(entries, program),
    hangs: reportHangs(mine),
    climbs: { count: climbsIn.length, max: maxGrade([...climbsIn]), maxBefore: maxGrade([...before]) },
    next: program.next ?? [],
  }
}

/** The hardest send of the program beats the one before it */
export function isNewMax(report: Pick<ProgramReport, 'climbs'>): boolean {
  const { max, maxBefore } = report.climbs
  return max != null && (maxBefore == null || gradeIndex(max) > gradeIndex(maxBefore))
}
