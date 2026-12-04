import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CompletedWorkout, ExerciseNote, WorkoutNote } from '../types'
import { useWorkoutStore } from './useWorkoutStore'

const makeWorkout = (overrides: Partial<CompletedWorkout> = {}): CompletedWorkout => ({
  id: 'w1',
  date: '2026-11-24',
  weekNumber: 8,
  dayType: 'finger_strength',
  dayTitle: 'Forza dita',
  completedAt: '2026-11-24T18:00:00.000Z',
  durationSeconds: 1800,
  exercisesCompleted: 4,
  exercisesTotal: 4,
  skippedExercises: [],
  ...overrides,
})

const makeExerciseNote = (overrides: Partial<ExerciseNote> = {}): ExerciseNote => ({
  id: 'en1',
  exerciseId: 'ex-1',
  date: '2026-11-24',
  createdAt: '2026-11-24T10:00:00.000Z',
  text: 'Buone sensazioni',
  ...overrides,
})

describe('useWorkoutStore', () => {
  beforeEach(() => {
    useWorkoutStore.getState().resetAll()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('sets programStartDate and records completed workouts', () => {
    const store = useWorkoutStore.getState()
    store.setProgramStartDate('2026-10-05')
    store.markComplete(makeWorkout())

    const state = useWorkoutStore.getState()
    expect(state.programStartDate).toBe('2026-10-05')
    expect(state.completedWorkouts).toHaveLength(1)
  })

  it('upsertWorkout inserts new records and updates matching id in place', () => {
    const store = useWorkoutStore.getState()
    store.upsertWorkout(makeWorkout({ id: 'run-1', partial: true, exercisesCompleted: 1 }))
    store.upsertWorkout(makeWorkout({ id: 'run-2', partial: false, exercisesCompleted: 4 }))
    store.upsertWorkout(makeWorkout({ id: 'run-1', partial: false, exercisesCompleted: 4, feeling: 5 }))

    const workouts = useWorkoutStore.getState().completedWorkouts
    expect(workouts).toHaveLength(2)
    expect(workouts[0]).toMatchObject({ id: 'run-1', partial: false, exercisesCompleted: 4, feeling: 5 })
    expect(workouts[1].id).toBe('run-2')
  })

  it('getCompletedCount excludes partial workouts', () => {
    const store = useWorkoutStore.getState()
    store.markComplete(makeWorkout({ id: 'w1', partial: false }))
    store.markComplete(makeWorkout({ id: 'w2', partial: true }))
    store.markComplete(makeWorkout({ id: 'w3' }))

    expect(useWorkoutStore.getState().getCompletedCount()).toBe(2)
  })

  it('getStreak delegates to computeStreak across workout dates', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 24, 18, 0))
    const store = useWorkoutStore.getState()
    store.markComplete(makeWorkout({ id: 'w1', date: '2026-11-22' }))
    store.markComplete(makeWorkout({ id: 'w2', date: '2026-11-24' }))

    expect(useWorkoutStore.getState().getStreak()).toBe(2)
  })

  it('adds workout notes and manages exercise notes (filter, sort newest first, update, delete)', () => {
    const store = useWorkoutStore.getState()
    const workoutNote: WorkoutNote = {
      id: 'n1',
      workoutId: 'w1',
      date: '2026-11-24',
      text: 'Sessione solida',
      feeling: 4,
    }
    store.addNote(workoutNote)
    expect(useWorkoutStore.getState().notes).toEqual([workoutNote])

    store.addExerciseNote(makeExerciseNote({ id: 'old', exerciseId: 'ex-1', createdAt: '2026-11-20T09:00:00.000Z', text: 'Vecchia' }))
    store.addExerciseNote(makeExerciseNote({ id: 'other', exerciseId: 'ex-2', createdAt: '2026-11-25T09:00:00.000Z', text: 'Altro' }))
    store.addExerciseNote(makeExerciseNote({ id: 'new', exerciseId: 'ex-1', createdAt: '2026-11-24T09:00:00.000Z', text: 'Nuova' }))

    expect(useWorkoutStore.getState().getExerciseNotes('ex-1').map((n) => n.id)).toEqual(['new', 'old'])

    store.updateExerciseNote('old', 'Aggiornata')
    expect(useWorkoutStore.getState().getExerciseNotes('ex-1').find((n) => n.id === 'old')?.text).toBe('Aggiornata')
    expect(useWorkoutStore.getState().getExerciseNotes('ex-2')[0].text).toBe('Altro')

    store.deleteExerciseNote('new')
    expect(useWorkoutStore.getState().getExerciseNotes('ex-1').map((n) => n.id)).toEqual(['old'])
  })

  it('resetAll clears all progress, dates and notes', () => {
    const store = useWorkoutStore.getState()
    store.setProgramStartDate('2026-10-05')
    store.markComplete(makeWorkout())
    store.addNote({ id: 'n1', workoutId: 'w1', date: '2026-11-24', text: 'ok', feeling: 3 })
    store.addExerciseNote(makeExerciseNote())

    store.resetAll()

    expect(useWorkoutStore.getState()).toMatchObject({
      programStartDate: null,
      completedWorkouts: [],
      notes: [],
      exerciseNotes: [],
    })
  })
})
