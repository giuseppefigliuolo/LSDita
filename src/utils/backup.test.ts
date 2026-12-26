import { beforeEach, describe, expect, it } from 'vitest'
import { useWorkoutStore } from '../store/useWorkoutStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { useLogbookStore } from '../store/useLogbookStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { useSetLogStore } from '../store/useSetLogStore'
import { useBodyStore } from '../store/useBodyStore'
import { useFallStore } from '../store/useFallStore'
import { useLiftWarmupStore } from '../store/useLiftWarmupStore'
import homeProgram from '../data/training-program.json'
import type { BodyEntry, Climb, CompletedWorkout, FallSession, SetLogEntry, TrainingDay, TrainingProgram } from '../types'
import {
  addPhotosToBackup,
  backupPhotos,
  backupProgramToLoad,
  buildBackup,
  restoreBackup,
  sanitizeSettings,
  type BackupSettings,
} from './backup'
import { maxGrade } from './climbGrades'
import { getWorkoutFeeling } from './feelings'

const workout: CompletedWorkout = {
  id: 'w1',
  date: '2026-11-24',
  weekNumber: 7,
  dayType: 'finger_strength',
  dayTitle: 'Max hangs',
  completedAt: '2026-11-24T18:00:00.000Z',
  durationSeconds: 1800,
  exercisesCompleted: 4,
  exercisesTotal: 4,
  skippedExercises: [],
}

const climb: Climb = {
  id: 'c1',
  date: '2026-11-22',
  name: 'Via del Sole',
  grade: '6b',
  style: 'sport',
  ascentType: 'redpoint',
  location: 'Ferentillo',
  rating: 4,
}

const logEntry: SetLogEntry = {
  id: 'gc-panca:123',
  track: 'gc-panca',
  exerciseName: 'Panca piana',
  programId: 'chiurazzi_ottobre',
  weekNumber: 1,
  date: '2026-12-08',
  runId: '123',
  sets: [{ kg: 80, reps: 6 }, null, { kg: 80, reps: 5 }],
}

const bodyEntry: BodyEntry = { id: 'b1', date: '2026-12-07', weightKg: 78.2, vita: 84, photoId: 'p1' }

const editedDay = homeProgram.weeks[0].days[0] as unknown as TrainingDay
const customProgram = { ...homeProgram, name: 'Mio' } as unknown as TrainingProgram

const fall: FallSession = { id: 'falls-2026-12-08', date: '2026-12-08', level: 3, falls: 2, anxiety: 4 }

function seed() {
  useWorkoutStore.setState({
    programStartDates: { lead_autumn_2026: '2026-10-12', chiurazzi_ottobre: '2026-12-02' },
    completedWorkouts: [workout],
    notes: [{ id: 'n1', workoutId: 'w1', date: '2026-11-24', text: 'ok', feeling: 4 }],
    exerciseNotes: [],
  })
  useBenchmarkStore.setState({ results: { lead_autumn_2026: { mid: { cr: '84' } } }, bodyweightKg: 67 })
  useLogbookStore.setState({ climbs: [climb], pyramidGoals: { 'crag:sends': '6c' } })
  useSetLogStore.setState({ entries: [logEntry], kgSteps: { 'gc-trazioni': 1.25 } })
  useLiftWarmupStore.setState({ off: ['gc-alzate-laterali'], saved: { 'gc-panca': { workKg: 80, sets: [{ kg: 45, reps: 10 }] } } })
  useBodyStore.setState({ entries: [bodyEntry] })
  useFallStore.setState({ sessions: [fall] })
  useSettingsStore.setState({
    customProgram,
    dayOverrides: { 'home:1:monday': editedDay },
  })
}

/** A fresh install's settings */
const DEFAULT_SETTINGS: BackupSettings = {
  selectedProgram: 'lead_autumn_2026',
  currentWeek: null,
  countdownDuration: 3,
  soundEnabled: true,
  voiceEnabled: true,
  muted: false,
  vibrationEnabled: true,
  volume: 0.8,
  timerConfig: { reps: 8, workTime: 7, restTime: 3 },
  timerPresets: [],
  ptMode: false,
  programBeforePt: null,
  weekBeforePt: null,
  barKg: 20,
  plates: [25, 20, 15, 10, 5, 2.5, 1.25],
  hangSteps: {},
  restClock: 'minutes',
  loadAdvice: true,
}

/** Everything a user could have changed in Impostazioni */
const MY_SETTINGS: BackupSettings = {
  selectedProgram: 'travel',
  currentWeek: 2,
  countdownDuration: 5,
  soundEnabled: false,
  voiceEnabled: false,
  muted: true,
  vibrationEnabled: false,
  volume: 0.3,
  timerConfig: { reps: 6, workTime: 10, restTime: 50 },
  timerPresets: [{ name: '4×20/40', reps: 4, workTime: 20, restTime: 40 }],
  ptMode: false,
  programBeforePt: null,
  weekBeforePt: null,
  barKg: 15,
  plates: [20, 10, 5, 2.5],
  hangSteps: { 'Trave mano aperta 20 mm': 1.25 },
  restClock: 'seconds',
  loadAdvice: false,
}

function wipe() {
  useWorkoutStore.getState().resetAll()
  useBenchmarkStore.setState({ results: {}, bodyweightKg: null })
  useLogbookStore.setState({ climbs: [], pyramidGoals: {} })
  useSetLogStore.setState({ entries: [], kgSteps: {} })
  useLiftWarmupStore.setState({ off: [], saved: {} })
  useBodyStore.setState({ entries: [] })
  useFallStore.setState({ sessions: [] })
  useSettingsStore.setState({ customProgram: null, dayOverrides: {}, ...DEFAULT_SETTINGS })
}

beforeEach(() => {
  wipe()
  seed()
})

describe('backup round trip', () => {
  it('restores everything the user created', () => {
    const backup = buildBackup()
    wipe()

    expect(restoreBackup(backup)).toEqual({ ok: true })

    expect(useWorkoutStore.getState()).toMatchObject({
      programStartDates: { lead_autumn_2026: '2026-10-12', chiurazzi_ottobre: '2026-12-02' },
      completedWorkouts: [workout],
      notes: [{ id: 'n1' }],
    })
    expect(useBenchmarkStore.getState()).toMatchObject({
      results: { lead_autumn_2026: { mid: { cr: '84' } } },
      bodyweightKg: 67,
    })
    expect(useLogbookStore.getState().climbs).toEqual([climb])
    expect(useSettingsStore.getState().dayOverrides).toEqual({ 'home:1:monday': editedDay })
    expect(useSettingsStore.getState().customProgram?.name).toBe('Mio')
    expect(useSetLogStore.getState().entries).toEqual([logEntry])
    expect(useBodyStore.getState().entries).toEqual([bodyEntry])
    expect(useSetLogStore.getState().kgSteps).toEqual({ 'gc-trazioni': 1.25 })
    expect(useLiftWarmupStore.getState().off).toEqual(['gc-alzate-laterali'])
    expect(useLiftWarmupStore.getState().saved).toEqual({ 'gc-panca': { workKg: 80, sets: [{ kg: 45, reps: 10 }] } })
    expect(useFallStore.getState().sessions).toEqual([fall])
    expect(useLogbookStore.getState().pyramidGoals).toEqual({ 'crag:sends': '6c' })
  })

  it('writes a version number', () => {
    expect(JSON.parse(buildBackup()).version).toBe(9)
  })

  it('keeps the falls and the pyramid goals when the backup predates them (version 6)', () => {
    const v6 = JSON.parse(buildBackup())
    v6.version = 6
    delete v6.falls
    delete v6.logbook.pyramidGoals
    useFallStore.setState({ sessions: [{ ...fall, level: 5 }] })
    useLogbookStore.setState({ pyramidGoals: { 'boulder:sends': '7a' } })

    expect(restoreBackup(JSON.stringify(v6))).toEqual({ ok: true })

    expect(useFallStore.getState().sessions).toEqual([{ ...fall, level: 5 }])
    expect(useLogbookStore.getState().pyramidGoals).toEqual({ 'boulder:sends': '7a' })
    expect(useLogbookStore.getState().climbs).toEqual([climb])
  })

  it('keeps the set log when the backup predates it, and cleans malformed sets', () => {
    const backup = JSON.parse(buildBackup())
    delete backup.setLog
    restoreBackup(JSON.stringify(backup))
    expect(useSetLogStore.getState().entries).toEqual([logEntry])

    backup.setLog = {
      entries: [{ ...logEntry, sets: [{ kg: 'x', reps: 3 }, { kg: 82.5, reps: 4 }] }, { id: 'broken' }],
    }
    restoreBackup(JSON.stringify(backup))
    expect(useSetLogStore.getState().entries).toEqual([
      { ...logEntry, sets: [null, { kg: 82.5, reps: 4 }] },
    ])
  })

  it('restores a version 3 backup (settings, no set log) without touching the set log', () => {
    const backup = JSON.parse(buildBackup())
    backup.version = 3
    delete backup.setLog
    delete backup.settings.ptMode
    delete backup.settings.programBeforePt
    useSetLogStore.setState({ entries: [] })

    expect(restoreBackup(JSON.stringify(backup))).toEqual({ ok: true })

    expect(useSetLogStore.getState().entries).toEqual([])
    expect(useSettingsStore.getState().ptMode).toBe(false)
  })
})

describe('settings', () => {
  it('are saved and come back: program, week, countdown, audio, vibration, volume, free timer', () => {
    useSettingsStore.setState(MY_SETTINGS)
    const backup = buildBackup()
    expect(JSON.parse(backup).settings).toEqual(MY_SETTINGS)
    wipe()

    expect(restoreBackup(backup)).toEqual({ ok: true })

    expect(useSettingsStore.getState()).toMatchObject(MY_SETTINGS)
  })

  it('leave out what is about this phone only', () => {
    useSettingsStore.setState({ lastBackupAt: '2026-12-01T10:00:00.000Z' })
    const { settings, program } = JSON.parse(buildBackup())
    expect(settings).not.toHaveProperty('lastBackupAt')
    // The uploaded program and edited sessions keep their own section
    expect(settings).not.toHaveProperty('customProgram')
    expect(settings).not.toHaveProperty('dayOverrides')
    expect(program.dayOverrides).toEqual({ 'home:1:monday': editedDay })
  })

  it('select the uploaded program when the backup has it', () => {
    useSettingsStore.setState({ selectedProgram: 'custom' })
    const backup = buildBackup()
    wipe()

    restoreBackup(backup)

    expect(useSettingsStore.getState()).toMatchObject({ selectedProgram: 'custom', customProgram: { name: 'Mio' } })
  })

  it('come back one by one: a setting missing from the file stays as it is', () => {
    const backup = JSON.parse(buildBackup())
    backup.settings = { countdownDuration: 7, muted: true }
    useSettingsStore.setState(MY_SETTINGS)

    restoreBackup(JSON.stringify(backup))

    expect(useSettingsStore.getState()).toMatchObject({ ...MY_SETTINGS, countdownDuration: 7, muted: true })
  })

  it('put the week back on automatic when the backup has it on automatic', () => {
    const backup = buildBackup() // currentWeek: null
    useSettingsStore.setState({ currentWeek: 4 })

    restoreBackup(backup)

    expect(useSettingsStore.getState().currentWeek).toBeNull()
  })
})

describe('sanitizeSettings', () => {
  it('keeps valid values as they are', () => {
    expect(sanitizeSettings(MY_SETTINGS, false)).toEqual(MY_SETTINGS)
  })

  it.each([
    ['an unknown program', { selectedProgram: 'boulder_2030' }],
    ['a program that is not a string', { selectedProgram: 3 }],
    ['week 0', { currentWeek: 0 }],
    ['a half week', { currentWeek: 2.5 }],
    ['a week as text', { currentWeek: '3' }],
    ['a week no program is that long', { currentWeek: 53 }],
    ['a countdown as text', { countdownDuration: '5' }],
    ['a volume that is not a number', { volume: null }],
    ['an infinite volume', { volume: Infinity }],
    ['a toggle as text', { soundEnabled: 'false', voiceEnabled: 0, muted: 'yes', vibrationEnabled: null }],
    ['a timer config missing a field', { timerConfig: { reps: 6, workTime: 10 } }],
    ['a timer config as text', { timerConfig: '6×10/50' }],
    ['presets that are not a list', { timerPresets: { name: '6×10/50' } }],
  ])('drops %s', (_, raw) => {
    expect(sanitizeSettings(raw, true)).toEqual({})
  })

  it('brings numbers out of range back into it', () => {
    expect(sanitizeSettings({ countdownDuration: 99, volume: 2 }, false)).toEqual({ countdownDuration: 10, volume: 1 })
    expect(sanitizeSettings({ countdownDuration: -3, volume: -0.5 }, false)).toEqual({ countdownDuration: 0, volume: 0 })
    expect(sanitizeSettings({ countdownDuration: 4.4 }, false)).toEqual({ countdownDuration: 4 })
  })

  it('rounds the timer into the editors\' range and renames presets from their numbers', () => {
    expect(sanitizeSettings({ timerConfig: { reps: 99, workTime: 0, restTime: 4.6 } }, false)).toEqual({
      timerConfig: { reps: 20, workTime: 1, restTime: 5 },
    })
    const timerPresets = [
      { name: '<b>mine</b>', reps: 6, workTime: 10, restTime: 50 },
      { name: 'again', reps: 6, workTime: 10, restTime: 50 },
      { reps: 'six', workTime: 10, restTime: 50 },
      null,
    ]
    expect(sanitizeSettings({ timerPresets }, false)).toEqual({
      timerPresets: [{ name: '6×10/50', reps: 6, workTime: 10, restTime: 50 }],
    })
    // An empty list is kept: every preset was deleted on purpose
    expect(sanitizeSettings({ timerPresets: [] }, false)).toEqual({ timerPresets: [] })
  })

  it('selects "custom" only when there is an uploaded program', () => {
    expect(sanitizeSettings({ selectedProgram: 'custom' }, true)).toEqual({ selectedProgram: 'custom' })
    expect(sanitizeSettings({ selectedProgram: 'custom' }, false)).toEqual({})
  })

  it('restores PT mode with the coach\'s program and the climbing one to go back to', () => {
    expect(
      sanitizeSettings({ ptMode: true, selectedProgram: 'chiurazzi_ottobre', programBeforePt: 'margherita' }, false),
    ).toEqual({ ptMode: true, selectedProgram: 'chiurazzi_ottobre', programBeforePt: 'margherita' })
  })

  it('keeps the program in step with the mode', () => {
    // A coach's program without PT mode is left out: the phone keeps its own
    expect(sanitizeSettings({ ptMode: false, selectedProgram: 'chiurazzi_ottobre' }, false)).toEqual({ ptMode: false })
    // PT mode turned on by the file picks the coach's program
    expect(sanitizeSettings({ ptMode: true }, false)).toEqual({ ptMode: true, selectedProgram: 'chiurazzi_ottobre' })
    // PT mode turned off by the file goes back to the program used before
    expect(
      sanitizeSettings({ ptMode: false }, false, {
        ptMode: true,
        selectedProgram: 'chiurazzi_ottobre',
        programBeforePt: 'travel',
      }),
    ).toEqual({ ptMode: false, selectedProgram: 'travel' })
    // A coach's program is never the one to go back to
    expect(sanitizeSettings({ programBeforePt: 'chiurazzi_ottobre' }, false)).toEqual({})
  })

  it("keeps a climbing file's pinned week for when PT mode goes off, not as the card's week", () => {
    const pt = { ptMode: true, selectedProgram: 'chiurazzi_ottobre' as const, programBeforePt: 'margherita' as const }
    // The phone stays on its card
    expect(sanitizeSettings({ selectedProgram: 'margherita', currentWeek: 3 }, false, pt)).toEqual({
      currentWeek: null,
      weekBeforePt: 3,
    })
    // A climbing file with the week it had kept for PT mode
    expect(sanitizeSettings({ ptMode: false, currentWeek: 5, weekBeforePt: 2 }, false)).toEqual({
      ptMode: false,
      currentWeek: 5,
      weekBeforePt: 2,
    })
    expect(sanitizeSettings({ weekBeforePt: 99 }, false)).toEqual({})
  })

  it('reads anything that is not an object as no settings', () => {
    expect(sanitizeSettings(undefined, false)).toEqual({})
    expect(sanitizeSettings(['travel'], false)).toEqual({})
    expect(sanitizeSettings('travel', false)).toEqual({})
  })
})

describe('backupProgramToLoad', () => {
  it('is the built-in program the backup selects', () => {
    useSettingsStore.setState({ selectedProgram: 'margherita' })
    expect(backupProgramToLoad(buildBackup())).toBe('margherita')
  })

  it('is null for the uploaded program, old backups, unknown ids and broken files', () => {
    useSettingsStore.setState({ selectedProgram: 'custom' })
    expect(backupProgramToLoad(buildBackup())).toBeNull()
    expect(backupProgramToLoad(JSON.stringify({ completedWorkouts: [] }))).toBeNull()
    expect(backupProgramToLoad(JSON.stringify({ completedWorkouts: [], settings: { selectedProgram: 'nope' } }))).toBeNull()
    expect(backupProgramToLoad('{oops')).toBeNull()
  })
})

describe('restoreBackup refuses files that are not backups', () => {
  it.each([
    ['unreadable JSON', '{oops', 'Il file non è un JSON leggibile.'],
    ['a training program', JSON.stringify(homeProgram), 'Il file non è un backup di LSDita.'],
    ['an array', '[]', 'Il file non è un backup di LSDita.'],
  ])('%s', (_, json, error) => {
    expect(restoreBackup(json)).toEqual({ ok: false, error })
    expect(useWorkoutStore.getState().completedWorkouts).toEqual([workout])
    expect(useLogbookStore.getState().climbs).toEqual([climb])
  })
})

describe('the session feeling', () => {
  it('survives a round trip, with and without a note', () => {
    useWorkoutStore.setState({
      completedWorkouts: [{ ...workout, feeling: 4 }, { ...workout, id: 'w2', feeling: 1 }],
      notes: [{ id: 'n1', workoutId: 'w1', date: '2026-11-24', text: 'ok', feeling: 4 }],
    })
    const backup = buildBackup()
    expect(JSON.parse(backup).completedWorkouts.map((w: CompletedWorkout) => w.feeling)).toEqual([4, 1])
    wipe()

    restoreBackup(backup)

    const [withNote, withoutNote] = useWorkoutStore.getState().completedWorkouts
    expect(withNote.feeling).toBe(4)
    expect(withoutNote.feeling).toBe(1)
  })

  it('stays on the note in backups from before it moved to the session', () => {
    // seed(): a session without feeling, its note with feeling 4
    const old = buildBackup()
    wipe()

    restoreBackup(old)

    const { completedWorkouts, notes } = useWorkoutStore.getState()
    expect(completedWorkouts[0]).not.toHaveProperty('feeling')
    expect(getWorkoutFeeling(completedWorkouts[0], notes[0])).toBe(4)
  })

  it('drops a feeling that is not one of the five', () => {
    const backup = JSON.parse(buildBackup())
    backup.completedWorkouts[0].feeling = 9
    wipe()

    restoreBackup(JSON.stringify(backup))

    expect(useWorkoutStore.getState().completedWorkouts).toEqual([workout])
  })
})

describe('older backups', () => {
  it('keep the sections they do not contain', () => {
    useSettingsStore.setState(MY_SETTINGS)
    const v1 = JSON.stringify({ programStartDate: null, completedWorkouts: [], notes: [], exerciseNotes: [] })

    expect(restoreBackup(v1).ok).toBe(true)

    expect(useWorkoutStore.getState().completedWorkouts).toEqual([])
    expect(useBenchmarkStore.getState().bodyweightKg).toBe(67)
    expect(useLogbookStore.getState().climbs).toEqual([climb])
    expect(useSettingsStore.getState().customProgram?.name).toBe('Mio')
    expect(useSettingsStore.getState()).toMatchObject(MY_SETTINGS)
  })

  it('from before the settings were saved (version 2) restore the rest and keep the settings', () => {
    const v2 = JSON.parse(buildBackup())
    delete v2.settings
    v2.version = 2
    useSettingsStore.setState(MY_SETTINGS)
    useLogbookStore.setState({ climbs: [] })

    expect(restoreBackup(JSON.stringify(v2))).toEqual({ ok: true })

    expect(useLogbookStore.getState().climbs).toEqual([climb])
    expect(useSettingsStore.getState()).toMatchObject(MY_SETTINGS)
  })

  it('keep boulders logged with Font grades as they are', () => {
    const boulder: Climb = { ...climb, id: 'c2', grade: '6B+', style: 'boulder' }
    const backup = JSON.parse(buildBackup())
    backup.logbook.climbs.push(boulder)
    wipe()

    restoreBackup(JSON.stringify(backup))

    const climbs = useLogbookStore.getState().climbs
    expect(climbs).toEqual([climb, boulder])
    expect(maxGrade(climbs)).toBe('6b+')
  })
  it('keep the projects followed in "Progetti in corso", and old climbs without the flag', () => {
    const project: Climb = { ...climb, id: 'c3', ascentType: 'project', attempts: 5, pinned: true }
    useLogbookStore.setState({ climbs: [climb, project] })
    const backup = buildBackup()
    wipe()

    restoreBackup(backup)

    const climbs = useLogbookStore.getState().climbs
    expect(climbs).toEqual([climb, project])
    expect(climbs[0]).not.toHaveProperty('pinned')
  })
})

describe('sanitizing', () => {
  it('keeps falls on the ladder, one per day, and goals on the scale', () => {
    const backup = JSON.parse(buildBackup())
    backup.falls.sessions = [
      { id: 'x', date: '2026-12-15', level: 4, falls: 3, anxiety: 2 },
      { date: '2026-12-15', level: 5, falls: 2, anxiety: 6 },
      { date: '2026-12-01', level: 8, falls: 2, anxiety: 2 },
      { date: '2026-12-02', level: 2, falls: 0, anxiety: 2 },
      { date: '2026-12-03', level: 2, falls: 2, anxiety: 11 },
      { date: 'ieri', level: 2, falls: 2, anxiety: 1 },
      { date: '2026-12-04', level: '2', falls: 2, anxiety: 1 },
      'junk',
      fall,
    ]
    backup.logbook.pyramidGoals = { 'crag:sends': '7a', 'crag:onsight': 'V5', 'gym:sends': 7 }
    wipe()

    restoreBackup(JSON.stringify(backup))

    expect(useFallStore.getState().sessions).toEqual([
      fall,
      { id: 'falls-2026-12-15', date: '2026-12-15', level: 5, falls: 2, anxiety: 6 },
    ])
    expect(useLogbookStore.getState().pyramidGoals).toEqual({ 'crag:sends': '7a' })
  })

  it('drops malformed climbs, edited sessions and test values', () => {
    const backup = JSON.parse(buildBackup())
    backup.logbook.climbs.push({ name: 'no id' }, 'junk', { ...climb, id: 'c9', pinned: 'yes' })
    backup.program.dayOverrides['home:1:tuesday'] = { dayOfWeek: 'tuesday' }
    backup.benchmarks.results.lead_autumn_2026.mid.max = 90
    wipe()

    restoreBackup(JSON.stringify(backup))

    // A pin that is not true/false is dropped, the climb stays
    expect(useLogbookStore.getState().climbs).toEqual([climb, { ...climb, id: 'c9' }])
    expect(Object.keys(useSettingsStore.getState().dayOverrides)).toEqual(['home:1:monday'])
    expect(useBenchmarkStore.getState().results).toEqual({ lead_autumn_2026: { mid: { cr: '84' } } })
  })

  it('ignores an invalid custom program', () => {
    const backup = JSON.parse(buildBackup())
    backup.program.customProgram = { name: 'broken' }
    wipe()
    restoreBackup(JSON.stringify(backup))
    expect(useSettingsStore.getState().customProgram).toBeNull()
  })

  it('clears the custom program and leaves "custom" when the backup has none', () => {
    useSettingsStore.setState({ selectedProgram: 'custom' })
    const backup = JSON.parse(buildBackup())
    backup.program.customProgram = null
    restoreBackup(JSON.stringify(backup))
    expect(useSettingsStore.getState()).toMatchObject({
      customProgram: null,
      selectedProgram: 'lead_autumn_2026',
    })
  })
})

describe('version 6: a start date per program, kilo steps', () => {
  it('writes the selected program\'s start date also on its own, for older versions of the app', () => {
    const file = JSON.parse(buildBackup())
    expect(file.programStartDates).toEqual({ lead_autumn_2026: '2026-10-12', chiurazzi_ottobre: '2026-12-02' })
    expect(file.programStartDate).toBe('2026-10-12')
  })

  it('gives the one start date of an older file to the program that file selects', () => {
    const old = { programStartDate: '2026-11-02', completedWorkouts: [], settings: { selectedProgram: 'margherita' } }
    restoreBackup(JSON.stringify(old))
    expect(useWorkoutStore.getState().programStartDates).toEqual({ margherita: '2026-11-02' })
  })

  it('gives it to the program selected on the phone when the file has no settings', () => {
    useSettingsStore.setState({ selectedProgram: 'travel' })
    restoreBackup(JSON.stringify({ programStartDate: '2026-11-02', completedWorkouts: [] }))
    expect(useWorkoutStore.getState().programStartDates).toEqual({ travel: '2026-11-02' })
  })

  it("never gives it to the coach's card: files that old predate PT mode", () => {
    useSettingsStore.setState({ ptMode: true, selectedProgram: 'chiurazzi_ottobre', programBeforePt: 'margherita' })
    restoreBackup(JSON.stringify({ programStartDate: '2026-09-01', completedWorkouts: [] }))
    expect(useWorkoutStore.getState().programStartDates).toEqual({ margherita: '2026-09-01' })
  })

  it('drops unknown programs, broken dates and kilo steps that make no sense', () => {
    const file = JSON.parse(buildBackup())
    file.programStartDates = { chiurazzi_ottobre: '2026-12-02', nope: '2026-12-02', margherita: 'ieri' }
    file.setLog.kgSteps = {
      'gc-panca': 2.5,
      'gc-pulley': 'x',
      'gc-pullover': 2,
      'gc-curl': 0,
      'gc-leg': -2.5,
      'gc-press': 500,
      'gc-row': null,
    }
    restoreBackup(JSON.stringify(file))
    expect(useWorkoutStore.getState().programStartDates).toEqual({ chiurazzi_ottobre: '2026-12-02' })
    expect(useSetLogStore.getState().kgSteps).toEqual({ 'gc-panca': 2.5, 'gc-pullover': 2 })
  })

  it("keeps a lift's own kilo step from its program: 1,5 or 3 kg come back too", () => {
    const file = JSON.parse(buildBackup())
    file.setLog.kgSteps = { 'gc-spinte': 3, 'lead-trazioni': 1.5, 'gc-stacco': 10, 'gc-panca': 1.25 }
    restoreBackup(JSON.stringify(file))
    expect(useSetLogStore.getState().kgSteps).toEqual({ 'gc-spinte': 3, 'lead-trazioni': 1.5, 'gc-stacco': 10, 'gc-panca': 1.25 })
  })

  it('keeps the lifts with the warm-up off when the file predates them (version 7)', () => {
    const file = JSON.parse(buildBackup())
    file.version = 7
    delete file.liftWarmup
    useLiftWarmupStore.setState({ off: ['gc-panca'] })
    restoreBackup(JSON.stringify(file))
    expect(useLiftWarmupStore.getState().off).toEqual(['gc-panca'])
  })

  it('keeps the warm-ups changed by hand when the file predates them (version 8)', () => {
    const file = JSON.parse(buildBackup())
    file.version = 8
    delete file.liftWarmup.saved
    useLiftWarmupStore.setState({ saved: { 'gc-pulley': { workKg: 50, sets: [{ kg: 25, reps: 10 }] } } })
    restoreBackup(JSON.stringify(file))
    expect(useLiftWarmupStore.getState().saved).toEqual({ 'gc-pulley': { workKg: 50, sets: [{ kg: 25, reps: 10 }] } })
  })

  it('drops the warm-up sets that make no sense, and the lifts left with none', () => {
    const file = JSON.parse(buildBackup())
    file.liftWarmup.saved = {
      'gc-panca': { workKg: 80, sets: [{ kg: 45, reps: 10 }, { kg: -5, reps: 3 }, { kg: 60, reps: 2.5 }, 'x'] },
      'gc-pulley': { workKg: 0, sets: [{ kg: 25, reps: 10 }] },
      'gc-spinte': { workKg: 20, sets: [] },
      'gc-curl': 'no',
    }
    restoreBackup(JSON.stringify(file))
    expect(useLiftWarmupStore.getState().saved).toEqual({ 'gc-panca': { workKg: 80, sets: [{ kg: 45, reps: 10 }] } })
  })

  it('drops what is not a lift in the warm-up list, and lifts written twice', () => {
    const file = JSON.parse(buildBackup())
    file.liftWarmup.off = ['gc-panca', 3, '', null, 'gc-panca', 'gc-pulley']
    restoreBackup(JSON.stringify(file))
    expect(useLiftWarmupStore.getState().off).toEqual(['gc-panca', 'gc-pulley'])
  })

  it('keeps the kilo steps when the file predates them', () => {
    const file = JSON.parse(buildBackup())
    delete file.setLog.kgSteps
    restoreBackup(JSON.stringify(file))
    expect(useSetLogStore.getState().kgSteps).toEqual({ 'gc-trazioni': 1.25 })
  })
})

describe('version 5: body, drops, plates, photos', () => {
  it('keeps the drops of a set and cleans the broken ones', () => {
    const withDrops = { ...logEntry, extras: { 3: [{ kg: 65, reps: 8 }, { kg: 52.5, reps: 6 }] } }
    useSetLogStore.setState({ entries: [withDrops] })
    const backup = JSON.parse(buildBackup())
    wipe()
    restoreBackup(JSON.stringify(backup))
    expect(useSetLogStore.getState().entries).toEqual([withDrops])

    backup.setLog.entries[0].extras = { 3: [{ kg: 'x' }, { kg: 50, reps: 5 }], zero: [{ kg: 1, reps: 1 }], 2: 'no' }
    restoreBackup(JSON.stringify(backup))
    expect(useSetLogStore.getState().entries[0].extras).toEqual({ 3: [{ kg: 50, reps: 5 }] })
  })

  it('keeps the body measurements when the backup predates them, and cleans odd values', () => {
    const backup = JSON.parse(buildBackup())
    delete backup.body
    restoreBackup(JSON.stringify(backup))
    expect(useBodyStore.getState().entries).toEqual([bodyEntry])

    backup.body = {
      entries: [
        { id: 'b2', date: '2026-12-09', weightKg: 'heavy', vita: 83, braccio: -2 },
        { id: 'b3', date: 'ieri', weightKg: 80 },
      ],
    }
    restoreBackup(JSON.stringify(backup))
    expect(useBodyStore.getState().entries).toEqual([{ id: 'b2', date: '2026-12-09', vita: 83 }])
  })

  it('checks the bar and keeps only plate sizes the app offers', () => {
    expect(sanitizeSettings({ barKg: 'twenty', plates: [20, 7, '5', 2.5] }, false)).toEqual({ plates: [20, 2.5] })
    expect(sanitizeSettings({ barKg: 99 }, false)).toEqual({ barKg: 50 })
  })

  it('keeps the hangboard step per grip, only the plate sizes offered', () => {
    expect(sanitizeSettings({ hangSteps: { a: 1.25, b: 3, c: '1', d: 0.5 } }, false)).toEqual({ hangSteps: { a: 1.25, d: 0.5 } })
    expect(sanitizeSettings({ hangSteps: [1] }, false)).toEqual({})
  })

  it('keeps the rest clock only when it is minutes or seconds', () => {
    expect(sanitizeSettings({ restClock: 'seconds' }, false)).toEqual({ restClock: 'seconds' })
    expect(sanitizeSettings({ restClock: 'hours' }, false)).toEqual({})
  })

  it('carries the photos that fit, newest first, and reads them back', () => {
    const photo = (id: string, date: string, size: number) => ({ id, date, dataUrl: `data:image/jpeg;base64,${'A'.repeat(size)}` })
    const photos = [photo('old', '2026-11-01', 60), photo('new', '2026-12-01', 60), photo('mid', '2026-11-15', 60)]
    const { json, included, excluded } = addPhotosToBackup(buildBackup(), photos, 200)
    expect({ included, excluded }).toEqual({ included: 2, excluded: 1 })
    expect(backupPhotos(json).map((p) => p.id)).toEqual(['new', 'mid'])
    expect(JSON.parse(json).body.entries).toEqual([bodyEntry])
  })

  it('reads no photos from an old, broken or odd file', () => {
    expect(backupPhotos(buildBackup())).toEqual([])
    expect(backupPhotos('{oops')).toEqual([])
    const odd = JSON.stringify({ body: { photos: [{ id: 'x', date: '2026-12-01', dataUrl: 'javascript:alert(1)' }] } })
    expect(backupPhotos(odd)).toEqual([])
  })
})
