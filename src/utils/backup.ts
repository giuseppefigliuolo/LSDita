import { useWorkoutStore } from '../store/useWorkoutStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { useLogbookStore } from '../store/useLogbookStore'
import {
  DEFAULT_PROGRAM,
  isPtProgram,
  MAX_COUNTDOWN_SECONDS,
  ptModeProgram,
  useSettingsStore,
} from '../store/useSettingsStore'
import { useSetLogStore } from '../store/useSetLogStore'
import { useLiftWarmupStore } from '../store/useLiftWarmupStore'
import type { SavedWarmup } from './liftWarmup'
import { useBodyStore } from '../store/useBodyStore'
import { fallSessionId, useFallStore } from '../store/useFallStore'
import type { BenchmarkResults } from '../store/useBenchmarkStore'
import type {
  AppSettings,
  BodyEntry,
  Climb,
  CompletedWorkout,
  FallSession,
  LoggedSet,
  ProgramId,
  SetLogEntry,
  TimerConfig,
  TimerPreset,
  TrainingDay,
  TrainingProgram,
} from '../types'
import { validateDay, validateProgram } from './validateProgram'
import { isFeeling } from './feelings'
import { isBuiltInProgram } from './programLoader'
import { presetName, TIMER_LIMITS } from './freeTimer'
import { PLATE_CHOICES } from './plates'
import { HANG_LOAD_STEPS } from './hangLoad'
import { isKgStep } from './setLog'
import { TOP_LEVEL } from './fallLadder'
import { gradeIndex } from './climbGrades'
import { isRestClock } from './restClock'

/**
 * 2: adds logbook, edited sessions and the custom program. 3: adds the
 * settings. 4: adds the set log (kg × reps) and PT mode to the settings.
 * 5: adds the body measurements (with the photos that fit), the drops and
 * mini-sets of the set log, and the bar and plates to the settings.
 * 6: a start date per program (`programStartDates`; `programStartDate`
 * stays, the selected program's, for older versions of the app) and the
 * kilo steps picked per lift. 7: the falls of the "scala del volo" and the
 * grade pyramid's goals picked by hand (in the logbook section). 8: the
 * lifts whose warm-up sets are turned off (`liftWarmup.off`). 9: the
 * warm-ups changed by hand, by lift (`liftWarmup.saved`)
 */
const BACKUP_VERSION = 9

/**
 * Progress photos go in the file while they fit in this many characters
 * (about 3 MB of photos), newest first; the rest stay on the phone only.
 */
export const PHOTO_BACKUP_BUDGET = 4_000_000

/**
 * The preferences a backup carries: program, week, countdown, audio, haptics,
 * the free timer's last config and saved presets, PT mode, the hangboard
 * step picked per grip, the rest clock and the hints on the kilos (fields an older app just ignores).
 * Not the custom program and edited sessions (they have their own section),
 * nor `lastBackupAt`, which is about this phone. The voice isn't stored: the
 * app picks the best Italian one the phone has.
 */
export type BackupSettings = Pick<
  AppSettings,
  | 'selectedProgram'
  | 'currentWeek'
  | 'countdownDuration'
  | 'soundEnabled'
  | 'voiceEnabled'
  | 'muted'
  | 'vibrationEnabled'
  | 'volume'
  | 'timerConfig'
  | 'timerPresets'
  | 'ptMode'
  | 'programBeforePt'
  | 'weekBeforePt'
  | 'barKg'
  | 'plates'
  | 'hangSteps'
  | 'restClock'
  | 'loadAdvice'
>

/** No program is that long: a week beyond it is a broken file */
const MAX_WEEK = 52

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}

/** programId → phaseId → testId → string; anything else in the file is dropped */
function sanitizeResults(raw: unknown): BenchmarkResults {
  const out: BenchmarkResults = {}
  if (!isObject(raw)) return out
  for (const [programId, phases] of Object.entries(raw)) {
    if (!isObject(phases)) continue
    for (const [phaseId, tests] of Object.entries(phases)) {
      if (!isObject(tests)) continue
      for (const [testId, value] of Object.entries(tests)) {
        if (typeof value !== 'string') continue
        out[programId] ??= {}
        out[programId][phaseId] ??= {}
        out[programId][phaseId][testId] = value
      }
    }
  }
  return out
}

/**
 * Sessions as they are, minus a `feeling` that isn't one of the five (sessions
 * from before v1.11 have none: their feeling lives on the note).
 */
function sanitizeWorkouts(raw: unknown[]): CompletedWorkout[] {
  return raw.map((w) => {
    if (!isObject(w) || !('feeling' in w) || isFeeling(w.feeling)) return w as unknown as CompletedWorkout
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { feeling, ...rest } = w
    return rest as unknown as CompletedWorkout
  })
}

function sanitizeClimbs(raw: unknown[]): Climb[] {
  return raw
    .filter(
      (c): c is Climb => isObject(c) && typeof c.id === 'string' && typeof c.date === 'string',
    )
    .map((c) => {
      // Followed in "Progetti in corso" only when set to true on purpose
      if (!('pinned' in c) || typeof c.pinned === 'boolean') return c
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { pinned, ...rest } = c
      return rest
    })
}

function isLoggedSet(x: unknown): x is LoggedSet {
  return (
    isObject(x) &&
    typeof x.kg === 'number' &&
    Number.isFinite(x.kg) &&
    typeof x.reps === 'number' &&
    Number.isFinite(x.reps)
  )
}

/** Entries with their identity fields; sets that aren't kg × reps become holes */
function sanitizeSetLog(raw: unknown[]): SetLogEntry[] {
  return raw
    .filter(
      (e): e is Record<string, unknown> =>
        isObject(e) &&
        ['id', 'track', 'exerciseName', 'programId', 'date', 'runId'].every(
          (k) => typeof e[k] === 'string',
        ) &&
        typeof e.weekNumber === 'number' &&
        Array.isArray(e.sets),
    )
    .map((e) => {
      const entry: SetLogEntry = {
        ...(e as unknown as SetLogEntry),
        sets: (e.sets as unknown[]).map((s) => (isLoggedSet(s) ? { kg: s.kg, reps: s.reps } : null)),
      }
      delete entry.extras
      const extras = sanitizeExtras(e.extras)
      return extras ? { ...entry, extras } : entry
    })
}

/** Drops and mini-sets by set number; anything else is dropped */
function sanitizeExtras(raw: unknown): SetLogEntry['extras'] | undefined {
  if (!isObject(raw)) return undefined
  const out: Record<number, LoggedSet[]> = {}
  for (const [key, list] of Object.entries(raw)) {
    const setNumber = Number(key)
    if (!Number.isInteger(setNumber) || setNumber < 1 || !Array.isArray(list)) continue
    const sets = list.filter(isLoggedSet).map((s) => ({ kg: s.kg, reps: s.reps }))
    if (sets.length > 0) out[setNumber] = sets
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function isWhole(x: unknown, min: number, max: number): x is number {
  return typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max
}

/** One session per day with a level on the ladder, a count and an anxiety 0–10; the rest is dropped */
function sanitizeFalls(raw: unknown[]): FallSession[] {
  const byDay = new Map<string, FallSession>()
  for (const s of raw) {
    if (!isObject(s) || typeof s.date !== 'string' || !ISO_DAY.test(s.date)) continue
    if (!isWhole(s.level, 1, TOP_LEVEL) || !isWhole(s.falls, 1, 99) || !isWhole(s.anxiety, 0, 10)) continue
    byDay.set(s.date, { id: fallSessionId(s.date), date: s.date, level: s.level, falls: s.falls, anxiety: s.anxiety })
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/** Pyramid goals by "kind:mode": grades on the scale only */
function sanitizePyramidGoals(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (!isObject(raw)) return out
  for (const [key, grade] of Object.entries(raw)) {
    if (typeof grade === 'string' && gradeIndex(grade) >= 0) out[key] = grade
  }
  return out
}

const BODY_FIELDS = ['weightKg', 'braccio', 'petto', 'vita', 'fianchi', 'coscia'] as const

/** Measurements with an id and a date; a value that isn't a sensible number is left out */
function sanitizeBody(raw: unknown[]): BodyEntry[] {
  return raw
    .filter(
      (e): e is Record<string, unknown> =>
        isObject(e) && typeof e.id === 'string' && typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date),
    )
    .map((e) => {
      const entry: BodyEntry = { id: e.id as string, date: e.date as string }
      for (const field of BODY_FIELDS) {
        const value = e[field]
        if (typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 500) entry[field] = value
      }
      if (typeof e.photoId === 'string') entry.photoId = e.photoId
      return entry
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Kilo steps by lift: any sensible step, not only the set log's own: a
 * program can give a lift 1,5 or 3 kg, and the step comes round to it
 */
function sanitizeKgSteps(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!isObject(raw)) return out
  for (const [track, step] of Object.entries(raw)) {
    if (isKgStep(step)) out[track] = step
  }
  return out
}

/** The lifts with the warm-up turned off: tracks, each once */
function sanitizeWarmupOff(raw: unknown[]): string[] {
  return [...new Set(raw.filter((t): t is string => typeof t === 'string' && t.length > 0))]
}

/** Warm-ups changed by hand: kilos and reps that make sense, after a first set with kilos */
function sanitizeSavedWarmups(raw: Record<string, unknown>): Record<string, SavedWarmup> {
  const out: Record<string, SavedWarmup> = {}
  for (const [track, value] of Object.entries(raw)) {
    if (!track || !isObject(value) || !Array.isArray(value.sets)) continue
    const workKg = Number(value.workKg)
    if (!Number.isFinite(workKg) || workKg <= 0) continue
    const sets = value.sets.flatMap((s) => {
      if (!isObject(s)) return []
      const kg = Number(s.kg)
      const reps = Number(s.reps)
      return Number.isFinite(kg) && kg >= 0 && Number.isInteger(reps) && reps > 0 ? [{ kg, reps }] : []
    })
    if (sets.length > 0) out[track] = { workKg, sets }
  }
  return out
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * Start dates by program. A file from before version 6 has one date: it
 * belonged to the program that file selects (or, without settings, to the
 * one selected on this phone)
 */
function sanitizeStartDates(data: Record<string, unknown>): Partial<Record<ProgramId, string>> {
  const out: Partial<Record<ProgramId, string>> = {}
  if (isObject(data.programStartDates)) {
    for (const [id, date] of Object.entries(data.programStartDates)) {
      if (isProgramId(id) && typeof date === 'string' && ISO_DAY.test(date)) out[id] = date
    }
    return out
  }
  if (typeof data.programStartDate === 'string' && ISO_DAY.test(data.programStartDate)) {
    const fileProgram = isObject(data.settings) ? data.settings.selectedProgram : undefined
    // Files this old predate PT mode: the date is a climbing program's, not the card's
    const phone = useSettingsStore.getState()
    const climbing = isPtProgram(phone.selectedProgram) ? (phone.programBeforePt ?? DEFAULT_PROGRAM) : phone.selectedProgram
    const owner = isProgramId(fileProgram) ? fileProgram : climbing
    out[owner] = data.programStartDate
  }
  return out
}

function sanitizeOverrides(raw: Record<string, unknown>): Record<string, TrainingDay> {
  const out: Record<string, TrainingDay> = {}
  for (const [key, day] of Object.entries(raw)) {
    if (validateDay(day) == null) out[key] = day as TrainingDay
  }
  return out
}

function isProgramId(x: unknown): x is ProgramId {
  return typeof x === 'string' && (x === 'custom' || isBuiltInProgram(x))
}

/** A finite number clamped into [min, max], or undefined when it isn't a number */
function inRange(x: unknown, min: number, max: number): number | undefined {
  if (typeof x !== 'number' || !Number.isFinite(x)) return undefined
  return Math.min(max, Math.max(min, x))
}

/** Reps and seconds when all three are numbers, rounded into the editors' range */
function sanitizeTimerConfig(raw: unknown): TimerConfig | undefined {
  if (!isObject(raw)) return undefined
  const out: Partial<TimerConfig> = {}
  for (const key of ['reps', 'workTime', 'restTime'] as const) {
    const value = inRange(raw[key], TIMER_LIMITS[key].min, TIMER_LIMITS[key].max)
    if (value === undefined) return undefined
    out[key] = Math.round(value)
  }
  return out as TimerConfig
}

/** The presets that are a valid config, renamed from it ("6×10/50") and without doubles */
function sanitizeTimerPresets(raw: unknown[]): TimerPreset[] {
  const out: TimerPreset[] = []
  for (const item of raw) {
    const config = sanitizeTimerConfig(item)
    if (!config) continue
    const name = presetName(config)
    if (!out.some((p) => p.name === name)) out.push({ name, ...config })
  }
  return out
}

/**
 * The settings the file has and that make sense; the rest is left out, so
 * the phone keeps its own. "custom" counts only when there is an uploaded
 * program to select (`hasCustom`, after the program section is restored).
 * The program always matches the mode: a coach's program only in PT mode
 * (`current` is the phone's mode and program, for a file that has only one
 * of the two).
 */
export function sanitizeSettings(
  raw: unknown,
  hasCustom: boolean,
  current: Pick<AppSettings, 'ptMode' | 'selectedProgram' | 'programBeforePt'> = {
    ptMode: false,
    selectedProgram: 'lead_autumn_2026',
    programBeforePt: null,
  },
): Partial<BackupSettings> {
  const out: Partial<BackupSettings> = {}
  if (!isObject(raw)) return out

  if (isProgramId(raw.selectedProgram) && (raw.selectedProgram !== 'custom' || hasCustom)) {
    out.selectedProgram = raw.selectedProgram
  }
  const isWeek = (w: unknown): w is number => typeof w === 'number' && Number.isInteger(w) && w >= 1 && w <= MAX_WEEK
  if (raw.currentWeek === null || isWeek(raw.currentWeek)) out.currentWeek = raw.currentWeek
  if (raw.weekBeforePt === null || isWeek(raw.weekBeforePt)) out.weekBeforePt = raw.weekBeforePt
  const countdown = inRange(raw.countdownDuration, 0, MAX_COUNTDOWN_SECONDS)
  if (countdown !== undefined) out.countdownDuration = Math.round(countdown)
  const volume = inRange(raw.volume, 0, 1)
  if (volume !== undefined) out.volume = volume
  for (const key of ['soundEnabled', 'voiceEnabled', 'muted', 'vibrationEnabled', 'loadAdvice'] as const) {
    if (typeof raw[key] === 'boolean') out[key] = raw[key]
  }
  const timerConfig = sanitizeTimerConfig(raw.timerConfig)
  if (timerConfig) out.timerConfig = timerConfig
  if (Array.isArray(raw.timerPresets)) out.timerPresets = sanitizeTimerPresets(raw.timerPresets)
  const barKg = inRange(raw.barKg, 0, 50)
  if (barKg !== undefined) out.barKg = barKg
  if (Array.isArray(raw.plates)) {
    out.plates = PLATE_CHOICES.filter((p) => (raw.plates as unknown[]).includes(p))
  }
  if (isObject(raw.hangSteps)) {
    const hangSteps: Record<string, number> = {}
    for (const [grip, step] of Object.entries(raw.hangSteps)) {
      if (HANG_LOAD_STEPS.some((s) => s === step)) hangSteps[grip] = step as number
    }
    out.hangSteps = hangSteps
  }
  if (isRestClock(raw.restClock)) out.restClock = raw.restClock

  if (typeof raw.ptMode === 'boolean') out.ptMode = raw.ptMode
  if (raw.programBeforePt === null || (isProgramId(raw.programBeforePt) && !isPtProgram(raw.programBeforePt))) {
    out.programBeforePt = raw.programBeforePt
  }
  const ptMode = out.ptMode ?? current.ptMode
  // PT mode goes by its start date: a week pinned in a file of the climbing
  // app (no PT mode in it) is the climbing week, kept for when PT goes off
  if (ptMode && raw.ptMode !== true && out.currentWeek != null) {
    if (out.weekBeforePt === undefined) out.weekBeforePt = out.currentWeek
    out.currentWeek = null
  }
  if (out.selectedProgram && isPtProgram(out.selectedProgram) !== ptMode) delete out.selectedProgram
  if (!out.selectedProgram && isPtProgram(current.selectedProgram) !== ptMode) {
    out.selectedProgram = ptModeProgram(
      {
        selectedProgram: current.selectedProgram,
        programBeforePt: out.programBeforePt !== undefined ? out.programBeforePt : current.programBeforePt,
        hasCustom,
      },
      ptMode,
    )
  }
  return out
}

/**
 * The built-in program a backup will select, if any: Impostazioni loads it
 * before restoring, or the page would make way for "Carico il programma…"
 * (and lose the "Backup ripristinato" banner) while its chunk arrives.
 */
export function backupProgramToLoad(json: string): Exclude<ProgramId, 'custom'> | null {
  try {
    const data: unknown = JSON.parse(json)
    if (!isObject(data) || !isObject(data.settings)) return null
    const id = data.settings.selectedProgram
    return typeof id === 'string' && isBuiltInProgram(id) ? id : null
  } catch {
    return null
  }
}

/** Everything the user created, in a single JSON */
export function buildBackup(): string {
  const { programStartDates, completedWorkouts, notes, exerciseNotes } =
    useWorkoutStore.getState()
  const { results, bodyweightKg } = useBenchmarkStore.getState()
  const { climbs, pyramidGoals } = useLogbookStore.getState()
  const {
    customProgram,
    dayOverrides,
    selectedProgram,
    currentWeek,
    countdownDuration,
    soundEnabled,
    voiceEnabled,
    muted,
    vibrationEnabled,
    volume,
    timerConfig,
    timerPresets,
    ptMode,
    programBeforePt,
    weekBeforePt,
    barKg,
    plates,
    hangSteps,
    restClock,
    loadAdvice,
  } = useSettingsStore.getState()
  const settings: BackupSettings = {
    selectedProgram,
    currentWeek,
    countdownDuration,
    soundEnabled,
    voiceEnabled,
    muted,
    vibrationEnabled,
    volume,
    timerConfig,
    timerPresets,
    ptMode,
    programBeforePt,
    weekBeforePt,
    barKg,
    plates,
    hangSteps,
    restClock,
    loadAdvice,
  }
  const { entries, kgSteps } = useSetLogStore.getState()
  const body = useBodyStore.getState().entries
  return JSON.stringify(
    {
      version: BACKUP_VERSION,
      programStartDates,
      // For the app before version 6, which knows one start date only
      programStartDate: programStartDates[selectedProgram] ?? null,
      completedWorkouts,
      notes,
      exerciseNotes,
      benchmarks: { results, bodyweightKg },
      logbook: { climbs, pyramidGoals },
      program: { customProgram, dayOverrides },
      settings,
      setLog: { entries, kgSteps },
      liftWarmup: { off: useLiftWarmupStore.getState().off, saved: useLiftWarmupStore.getState().saved },
      body: { entries: body },
      falls: { sessions: useFallStore.getState().sessions },
    },
    null,
    2,
  )
}

export type RestoreResult = { ok: true } | { ok: false; error: string }

/**
 * Restores a backup. Nothing is touched unless the file looks like a backup.
 * Sections added in later versions (tests, logbook, edited sessions,
 * settings) are only replaced when the file contains them, so an old backup
 * doesn't wipe them; within the settings, each one only when it's there.
 */
export function restoreBackup(json: string): RestoreResult {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, error: 'Il file non è un JSON leggibile.' }
  }
  if (!isObject(data) || !Array.isArray(data.completedWorkouts)) {
    return { ok: false, error: 'Il file non è un backup di LSDita.' }
  }

  useWorkoutStore.setState({
    programStartDates: sanitizeStartDates(data),
    completedWorkouts: sanitizeWorkouts(data.completedWorkouts),
    notes: Array.isArray(data.notes) ? data.notes : [],
    exerciseNotes: Array.isArray(data.exerciseNotes) ? data.exerciseNotes : [],
  })

  if (isObject(data.benchmarks)) {
    const { results, bodyweightKg } = data.benchmarks
    useBenchmarkStore.setState({
      results: sanitizeResults(results),
      bodyweightKg:
        typeof bodyweightKg === 'number' && Number.isFinite(bodyweightKg) ? bodyweightKg : null,
    })
  }

  if (isObject(data.logbook) && Array.isArray(data.logbook.climbs)) {
    useLogbookStore.setState({ climbs: sanitizeClimbs(data.logbook.climbs) })
  }
  if (isObject(data.logbook) && isObject(data.logbook.pyramidGoals)) {
    useLogbookStore.setState({ pyramidGoals: sanitizePyramidGoals(data.logbook.pyramidGoals) })
  }

  if (isObject(data.falls) && Array.isArray(data.falls.sessions)) {
    useFallStore.setState({ sessions: sanitizeFalls(data.falls.sessions) })
  }

  if (isObject(data.setLog) && Array.isArray(data.setLog.entries)) {
    useSetLogStore.setState({ entries: sanitizeSetLog(data.setLog.entries) })
  }
  if (isObject(data.setLog) && isObject(data.setLog.kgSteps)) {
    useSetLogStore.setState({ kgSteps: sanitizeKgSteps(data.setLog.kgSteps) })
  }
  if (isObject(data.liftWarmup) && Array.isArray(data.liftWarmup.off)) {
    useLiftWarmupStore.setState({ off: sanitizeWarmupOff(data.liftWarmup.off) })
  }
  if (isObject(data.liftWarmup) && isObject(data.liftWarmup.saved)) {
    useLiftWarmupStore.setState({ saved: sanitizeSavedWarmups(data.liftWarmup.saved) })
  }

  if (isObject(data.body) && Array.isArray(data.body.entries)) {
    useBodyStore.setState({ entries: sanitizeBody(data.body.entries) })
  }

  if (isObject(data.program)) {
    const { customProgram, dayOverrides } = data.program
    const settings = useSettingsStore.getState()
    if (isObject(dayOverrides)) {
      useSettingsStore.setState({ dayOverrides: sanitizeOverrides(dayOverrides) })
    }
    if (customProgram === null) {
      settings.setCustomProgram(null)
    } else if (customProgram !== undefined) {
      const result = validateProgram(customProgram)
      if (result.ok) settings.setCustomProgram(result.program as TrainingProgram)
    }
  }

  // After the program section: "custom" needs the uploaded program to be there
  const settings = sanitizeSettings(
    data.settings,
    useSettingsStore.getState().customProgram != null,
    useSettingsStore.getState(),
  )
  if (Object.keys(settings).length > 0) useSettingsStore.setState(settings)

  return { ok: true }
}

/** A progress photo as it travels in the backup */
export interface BackupPhoto {
  id: string
  date: string
  /** data:image/jpeg;base64,… */
  dataUrl: string
}

/**
 * Adds the photos to a backup while they fit in `budget` characters, newest
 * first; says how many stayed out (they remain on the phone).
 */
export function addPhotosToBackup(
  json: string,
  photos: BackupPhoto[],
  budget = PHOTO_BACKUP_BUDGET,
): { json: string; included: number; excluded: number } {
  const data = JSON.parse(json) as Record<string, unknown>
  const kept: BackupPhoto[] = []
  let used = 0
  for (const photo of [...photos].sort((a, b) => b.date.localeCompare(a.date))) {
    if (used + photo.dataUrl.length > budget) continue
    used += photo.dataUrl.length
    kept.push(photo)
  }
  const body = isObject(data.body) ? data.body : { entries: [] }
  data.body = { ...body, photos: kept }
  return { json: JSON.stringify(data, null, 2), included: kept.length, excluded: photos.length - kept.length }
}

/** The photos a backup carries (images only; anything else is left out) */
export function backupPhotos(json: string): BackupPhoto[] {
  try {
    const data: unknown = JSON.parse(json)
    if (!isObject(data) || !isObject(data.body) || !Array.isArray(data.body.photos)) return []
    return data.body.photos.filter(
      (p): p is BackupPhoto =>
        isObject(p) &&
        typeof p.id === 'string' &&
        typeof p.date === 'string' &&
        typeof p.dataUrl === 'string' &&
        p.dataUrl.startsWith('data:image/'),
    )
  } catch {
    return []
  }
}
