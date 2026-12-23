import type {
  CompletedExercise,
  CompletedWorkout,
  Exercise,
  LoggedSet,
  ProgramId,
  SetLogEntry,
  TrainingDay,
  TrainingProgram,
} from '../types'
import type { Feeling } from './feelings'
import { getDayRuns } from './dayStatus'
import { getDayOfWeekIndex, parseLocalDate, toLocalISODate } from './dateUtils'
import { canAdjustLoad, withLoadAdjust } from './hangLoad'
import { recordExercise } from './lastTime'
import { plannedKgFor } from './programUtils'
import { estimateSessionSeconds, type LiftsAsDone } from './sessionDuration'
import { getTrackHistory, listRecords, loggedSets, setLogEntryId, suggestSet, type RecordEvent } from './setLog'

/**
 * "Registra a mano": a session done without the phone, written down after.
 * It is saved as a run like the timer's (a CompletedWorkout, and an entry of
 * the set log for every lift), so Home, Progressi, the records and the
 * Bilancio read it the same way. What the timer measures (time, time hung)
 * is estimated from the sets done.
 */

/** The lifts' warm-ups as you left them, for the estimate (useLiftsAsDone) */
export type ManualWarmups = Pick<LiftsAsDone, 'warmupOff' | 'saved'>

/** One exercise of the session as written down */
export interface ManualExercise {
  /** Done at all; unticked it was skipped */
  done: boolean
  /** The "oppure" was done in its place */
  useAlternative: boolean
  /** A lift (with `track`): every set done, kg × reps */
  sets: LoggedSet[]
  /** Anything else: how many sets were done */
  setsDone: number
  /** Hangboard with a CR load: kilos hung over the card's (negative: under) */
  loadAdjust: number
}

/** The exercise as done: its "oppure" if picked, the hangboard load moved */
export function doneExercise(planned: Exercise, state: Pick<ManualExercise, 'useAlternative' | 'loadAdjust'>): Exercise {
  const exercise = state.useAlternative && planned.alternative ? planned.alternative : planned
  return withLoadAdjust(exercise, state.loadAdjust)
}

/** The first day of week `week` (YYYY-MM-DD): the program's own calendar, else the day it was started */
export function weekStartDate(
  program: Pick<TrainingProgram, 'startDate'>,
  userStart: string | null,
  week: number,
): string | null {
  const start = program.startDate ?? userStart
  if (!start) return null
  const d = parseLocalDate(start)
  d.setDate(d.getDate() + (week - 1) * 7)
  return toLocalISODate(d)
}

/**
 * The day the program had the session in week `week`: the weekday of its
 * key ("monday") within the week. null for a "quando vuoi" session
 * ("casa-a") or a program not started.
 */
export function plannedDate(weekStart: string | null, dayOfWeek: string): string | null {
  const weekday = getDayOfWeekIndex(dayOfWeek)
  if (!weekStart || weekday < 0) return null
  const first = parseLocalDate(weekStart)
  // getDay(): 0 is Sunday; the key's index: 0 is Monday
  const offset = (weekday - ((first.getDay() + 6) % 7) + 7) % 7
  first.setDate(first.getDate() + offset)
  return toLocalISODate(first)
}

/**
 * The day the form starts from: the run's own, when correcting one; else the
 * planned day if it's already past, else the last day of a week gone by,
 * else today. Never a day to come.
 */
export function defaultLogDate(opts: {
  existing?: string
  planned: string | null
  weekStart: string | null
  today: string
}): string {
  const { existing, planned, weekStart, today } = opts
  if (existing) return existing
  if (planned && planned <= today) return planned
  if (weekStart) {
    const end = parseLocalDate(weekStart)
    end.setDate(end.getDate() + 6)
    const last = toLocalISODate(end)
    if (last < today) return last
  }
  return today
}

/**
 * The run "Modifica" opens: the last finished run of the day in that week,
 * else an interrupted one (written down, it gets finished). A `daily` day is
 * done again every day: there the form always adds a new run.
 */
export function runToEdit(
  workouts: CompletedWorkout[],
  week: number,
  day: Pick<TrainingDay, 'dayOfWeek' | 'type' | 'daily'>,
): CompletedWorkout | null {
  if (day.daily) return null
  const runs = [...getDayRuns(workouts, week, day)].sort((a, b) => b.completedAt.localeCompare(a.completedAt))
  return runs.find((w) => !w.partial) ?? runs[0] ?? null
}

/**
 * The run's id in the set log. Timer runs use their start time; a run written
 * down later gets the chosen day at the time of saving, so it sorts with the
 * other runs of that day. An old "segnata come completata" run has none.
 */
export function runIdOf(workout: CompletedWorkout, week: number, dayOfWeek: string): string | null {
  const prefix = `${week}-${dayOfWeek}-${workout.date}-`
  return workout.id.startsWith(prefix) ? workout.id.slice(prefix.length) : null
}

/** A new run's id: the chosen day at `now`'s time of day */
export function newRunId(date: string, now: Date = new Date()): string {
  const d = parseLocalDate(date)
  d.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds())
  return String(d.getTime())
}

/**
 * The sets a lift starts from: those of the run being corrected, else what
 * the runner would suggest set by set (last time, the card's load, the
 * planned reps)
 */
function startingSets(
  exercise: Exercise,
  entries: SetLogEntry[],
  program: TrainingProgram,
  programId: ProgramId,
  existingRunId: string | null,
): LoggedSet[] {
  const track = exercise.track!
  if (existingRunId) {
    const own = entries.find((e) => e.id === setLogEntryId(track, existingRunId))
    if (own && loggedSets(own).length > 0) return loggedSets(own)
  }
  const last = getTrackHistory(entries, track, existingRunId ?? undefined)[0]
  const plannedThen = last && last.programId === programId ? plannedKgFor(program, track, last.weekNumber) : undefined
  const sets: LoggedSet[] = []
  for (let n = 1; n <= Math.max(1, exercise.sets); n++) {
    const thisRun = { sets } as SetLogEntry
    sets.push(suggestSet(exercise, n, thisRun, last, plannedThen))
  }
  return sets
}

/**
 * What the form opens with, one state per planned exercise: a new run is
 * all done as planned (you change what went otherwise); a run being
 * corrected is as it was saved
 */
export function initialDraft(opts: {
  day: TrainingDay
  program: TrainingProgram
  programId: ProgramId
  entries: SetLogEntry[]
  existing: CompletedWorkout | null
  existingRunId: string | null
}): ManualExercise[] {
  const { day, program, programId, entries, existing, existingRunId } = opts
  // Runs saved before 1.22, and sessions only marked done, don't list their exercises
  const saved = existing && Array.isArray(existing.exercises) ? existing.exercises : null
  return day.exercises.map((planned) => {
    const record = saved?.find((e) => e.exerciseId === planned.id || e.exerciseId === planned.alternative?.id)
    const useAlternative = record != null && planned.alternative != null && record.exerciseId === planned.alternative.id
    const exercise = useAlternative ? planned.alternative! : planned
    const loadAdjust =
      record?.load?.planned != null && canAdjustLoad(exercise) ? record.load.total - record.load.planned : 0
    const sets = exercise.track ? startingSets(exercise, entries, program, programId, existingRunId) : []
    return {
      done: saved ? record != null : true,
      useAlternative,
      sets,
      setsDone: record?.setsDone ?? exercise.sets,
      loadAdjust,
    }
  })
}

/** The sets the form keeps for a lift when its "oppure" is switched: those of the other lift */
export function setsForSwitch(
  planned: Exercise,
  useAlternative: boolean,
  entries: SetLogEntry[],
  program: TrainingProgram,
  programId: ProgramId,
  existingRunId: string | null,
): LoggedSet[] {
  const exercise = useAlternative && planned.alternative ? planned.alternative : planned
  return exercise.track ? startingSets(exercise, entries, program, programId, existingRunId) : []
}

/**
 * Set `index` changed to `value`: the sets after it not touched yet follow it
 * (the same kilos; the same reps when they had the reps it had), so a 4×6 at
 * the same load is written once
 */
export function changeSet(
  sets: LoggedSet[],
  touched: boolean[],
  index: number,
  value: LoggedSet,
): { sets: LoggedSet[]; touched: boolean[] } {
  const before = sets[index]
  const next = sets.map((s, i) => {
    if (i === index) return value
    if (i < index || touched[i]) return s
    return { kg: value.kg, reps: before && s.reps === before.reps ? value.reps : s.reps }
  })
  const marked = sets.map((_, i) => (i === index ? true : (touched[i] ?? false)))
  return { sets: next, touched: marked }
}

/** Sets done of an exercise in the form */
export function setsDoneOf(planned: Exercise, state: ManualExercise): number {
  const exercise = doneExercise(planned, state)
  return exercise.track ? state.sets.length : state.setsDone
}

/**
 * The time the timer would have counted, from the sets done: the session,
 * estimated as the plan's (estimateSessionSeconds, the warm-ups from the
 * kilos written, as you left them: turned off, or changed by hand), and the
 * time hung (the work of timed exercises only, like the runner's "Appeso")
 */
export function estimateSeconds(
  day: TrainingDay,
  states: ManualExercise[],
  warmups: ManualWarmups = {},
): { duration: number; hang: number } {
  const done: Exercise[] = []
  const firstKg = new Map<object, number>()
  let hang = 0
  day.exercises.forEach((planned, i) => {
    const state = states[i]
    if (!state?.done) return
    const sets = setsDoneOf(planned, state)
    if (sets <= 0) return
    const e = { ...doneExercise(planned, state), sets }
    done.push(e)
    if (e.track && state.sets[0]) firstKg.set(e, state.sets[0].kg)
    if (e.type !== 'reps') hang += sets * e.repsPerSet * e.hangTime
  })
  const duration = estimateSessionSeconds(done, { ...warmups, workKg: (e) => firstKg.get(e) })
  return { duration: Math.round(duration), hang: Math.round(hang) }
}

/** What saving the form writes: the run, and the set log entries of its lifts */
export function buildManualRun(opts: {
  day: TrainingDay
  week: number
  programId: ProgramId
  date: string
  runId: string
  states: ManualExercise[]
  feeling: Feeling
  /** The run being corrected: its time of saving stays */
  existing: CompletedWorkout | null
  /** Drops and mini-sets of the run being corrected, kept on the lifts that still have the set */
  existingEntries?: SetLogEntry[]
  warmups?: ManualWarmups
  now?: Date
}): { workout: CompletedWorkout; entries: SetLogEntry[] } {
  const { day, week, programId, date, runId, states, feeling, existing, existingEntries = [], warmups, now = new Date() } = opts
  const exercises: CompletedExercise[] = []
  const skipped: string[] = []
  const entries: SetLogEntry[] = []

  day.exercises.forEach((planned, i) => {
    const state = states[i]
    const exercise = doneExercise(planned, state)
    const setsDone = setsDoneOf(planned, state)
    if (!state.done || setsDone <= 0) {
      skipped.push(exercise.id)
      return
    }
    exercises.push(recordExercise(exercise, setsDone, exercise.sets))
    if (exercise.track) {
      const old = existingEntries.find((e) => e.track === exercise.track)
      const extras = old?.extras
        ? Object.fromEntries(Object.entries(old.extras).filter(([n]) => Number(n) <= state.sets.length))
        : undefined
      entries.push({
        id: setLogEntryId(exercise.track, runId),
        track: exercise.track,
        exerciseName: exercise.name,
        programId,
        weekNumber: week,
        date,
        runId,
        sets: state.sets,
        ...(extras && Object.keys(extras).length > 0 ? { extras } : {}),
      })
    }
  })

  const { duration, hang } = estimateSeconds(day, states, warmups)
  const at = parseLocalDate(date)
  at.setHours(now.getHours(), now.getMinutes(), now.getSeconds())
  const workout: CompletedWorkout = {
    id: `${week}-${day.dayOfWeek}-${date}-${runId}`,
    date,
    weekNumber: week,
    programId,
    dayType: day.type,
    dayTitle: day.title,
    completedAt: existing && existing.date === date ? existing.completedAt : at.toISOString(),
    durationSeconds: duration,
    hangSeconds: hang,
    exercisesCompleted: exercises.length,
    exercisesTotal: day.exercises.length,
    skippedExercises: skipped,
    exercises,
    feeling,
    manual: true,
  }
  return { workout, entries }
}

/**
 * The records the save brings: sets of this run that are records once it is
 * in the log, and weren't before it (a run corrected doesn't celebrate twice).
 * One per lift, its best.
 */
export function newRecords(before: SetLogEntry[], after: SetLogEntry[], runId: string): RecordEvent[] {
  const key = (r: RecordEvent) => `${r.track}|${r.kind}|${r.set.kg}|${r.set.reps}`
  const had = new Set(listRecords(before).filter((r) => r.runId === runId).map(key))
  // Oldest first, and one per lift: its best set (the last record it set)
  const fresh = listRecords(after)
    .filter((r) => r.runId === runId && !had.has(key(r)))
    .reverse()
  return fresh.filter((r, i) => !fresh.slice(i + 1).some((later) => later.track === r.track))
}
