import { beforeEach, describe, expect, it } from 'vitest'
import { useWorkoutStore } from '../store/useWorkoutStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { useLogbookStore } from '../store/useLogbookStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { useSetLogStore } from '../store/useSetLogStore'
import homeProgram from '../data/training-program.json'
import type { Climb, CompletedWorkout, SetLogEntry, TrainingDay, TrainingProgram } from '../types'
import { buildBackup, restoreBackup } from './backup'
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

const editedDay = homeProgram.weeks[0].days[0] as unknown as TrainingDay
const customProgram = { ...homeProgram, name: 'Mio' } as unknown as TrainingProgram

function seed() {
  useWorkoutStore.setState({
    programStartDate: '2026-10-12',
    completedWorkouts: [workout],
    notes: [{ id: 'n1', workoutId: 'w1', date: '2026-11-24', text: 'ok', feeling: 4 }],
    exerciseNotes: [],
  })
  useBenchmarkStore.setState({ results: { lead_autumn_2026: { mid: { cr: '84' } } }, bodyweightKg: 67 })
  useLogbookStore.setState({ climbs: [climb] })
  useSetLogStore.setState({ entries: [logEntry] })
  useSettingsStore.setState({
    customProgram,
    dayOverrides: { 'home:1:monday': editedDay },
  })
}

function wipe() {
  useWorkoutStore.getState().resetAll()
  useBenchmarkStore.setState({ results: {}, bodyweightKg: null })
  useLogbookStore.setState({ climbs: [] })
  useSetLogStore.setState({ entries: [] })
  useSettingsStore.setState({ customProgram: null, dayOverrides: {}, selectedProgram: 'lead_autumn_2026' })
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
      programStartDate: '2026-10-12',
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
  })

  it('writes a version number', () => {
    expect(JSON.parse(buildBackup()).version).toBe(3)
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
    const v1 = JSON.stringify({ programStartDate: null, completedWorkouts: [], notes: [], exerciseNotes: [] })

    expect(restoreBackup(v1).ok).toBe(true)

    expect(useWorkoutStore.getState().completedWorkouts).toEqual([])
    expect(useBenchmarkStore.getState().bodyweightKg).toBe(67)
    expect(useLogbookStore.getState().climbs).toEqual([climb])
    expect(useSettingsStore.getState().customProgram?.name).toBe('Mio')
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
