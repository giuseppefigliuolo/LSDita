import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { computeStreak } from '../utils/streak'
import type { CompletedWorkout, ExerciseNote, ProgramId, WorkoutNote } from '../types'
import { DEFAULT_PROGRAM, isPtProgram } from './useSettingsStore'

interface WorkoutStore {
  /**
   * The day each program was started ("Inizia il Programma"), by program:
   * switching program (or PT mode) never carries one program's weeks into
   * another. Programs with a fixed calendar have their own `startDate`.
   */
  programStartDates: Partial<Record<ProgramId, string>>
  completedWorkouts: CompletedWorkout[]
  notes: WorkoutNote[]
  exerciseNotes: ExerciseNote[]

  setProgramStartDate: (programId: ProgramId, date: string) => void
  markComplete: (workout: CompletedWorkout) => void
  upsertWorkout: (workout: CompletedWorkout) => void
  /**
   * Saves a run written down by hand ("Registra a mano") in place of `oldId`
   * (the run corrected, if any: its id changes with its day), with its note:
   * the old run's note goes, the new one (if any) takes its place
   */
  replaceRun: (oldId: string | null, workout: CompletedWorkout, note: WorkoutNote | null) => void
  /** Takes a session out, with its note ("Elimina la sessione" when correcting one by hand) */
  removeRun: (id: string) => void
  addNote: (note: WorkoutNote) => void
  addExerciseNote: (note: ExerciseNote) => void
  updateExerciseNote: (id: string, text: string) => void
  deleteExerciseNote: (id: string) => void
  getExerciseNotes: (exerciseId: string) => ExerciseNote[]
  getCompletedCount: () => number
  getStreak: () => number
  resetAll: () => void
}

export const useWorkoutStore = create<WorkoutStore>()(
  persist(
    (set, get) => ({
      programStartDates: {},
      completedWorkouts: [],
      notes: [],
      exerciseNotes: [],

      setProgramStartDate: (programId, date) =>
        set((state) => ({ programStartDates: { ...state.programStartDates, [programId]: date } })),

      markComplete: (workout) =>
        set((state) => ({
          completedWorkouts: [...state.completedWorkouts, workout]
        })),

      upsertWorkout: (workout) =>
        set((state) => {
          const exists = state.completedWorkouts.some((w) => w.id === workout.id)
          return {
            completedWorkouts: exists
              ? state.completedWorkouts.map((w) =>
                  w.id === workout.id ? workout : w
                )
              : [...state.completedWorkouts, workout]
          }
        }),

      replaceRun: (oldId, workout, note) =>
        set((state) => {
          const gone = new Set([oldId, workout.id].filter((id): id is string => id != null))
          return {
            completedWorkouts: [...state.completedWorkouts.filter((w) => !gone.has(w.id)), workout],
            notes: [...state.notes.filter((n) => !gone.has(n.workoutId)), ...(note ? [note] : [])],
          }
        }),

      removeRun: (id) =>
        set((state) => ({
          completedWorkouts: state.completedWorkouts.filter((w) => w.id !== id),
          notes: state.notes.filter((n) => n.workoutId !== id),
        })),

      addNote: (note) =>
        set((state) => ({
          notes: [...state.notes, note]
        })),

      addExerciseNote: (note) =>
        set((state) => ({
          exerciseNotes: [...state.exerciseNotes, note]
        })),

      updateExerciseNote: (id, text) =>
        set((state) => ({
          exerciseNotes: state.exerciseNotes.map((n) =>
            n.id === id ? { ...n, text } : n
          )
        })),

      deleteExerciseNote: (id) =>
        set((state) => ({
          exerciseNotes: state.exerciseNotes.filter((n) => n.id !== id)
        })),

      getExerciseNotes: (exerciseId) =>
        get()
          .exerciseNotes.filter((n) => n.exerciseId === exerciseId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),

      getCompletedCount: () =>
        get().completedWorkouts.filter((w) => !w.partial).length,

      getStreak: () => computeStreak(get().completedWorkouts.map((w) => w.date)),

      resetAll: () =>
        set({
          programStartDates: {},
          completedWorkouts: [],
          notes: [],
          exerciseNotes: []
        })
    }),
    {
      name: 'LSDita-workout-store',
      version: 1,
      migrate: (persisted, version) => migrateWorkoutStore(persisted, version) as unknown as WorkoutStore
    }
  )
)

/**
 * The climbing program selected on this phone, read straight from its saved
 * settings: in PT mode the one to go back to. The old single start date was
 * the climbing app's (a coach's card got it and counted 38 weeks).
 */
function climbingProgramOnDisk(): ProgramId {
  try {
    const raw = localStorage.getItem('LSDita-settings')
    const state = raw ? JSON.parse(raw)?.state : undefined
    const id: unknown = state?.selectedProgram
    if (typeof id !== 'string') return DEFAULT_PROGRAM
    if (!isPtProgram(id as ProgramId)) return id as ProgramId
    const before: unknown = state?.programBeforePt
    return typeof before === 'string' && !isPtProgram(before as ProgramId) ? (before as ProgramId) : DEFAULT_PROGRAM
  } catch {
    return DEFAULT_PROGRAM
  }
}

/**
 * Version 0 had one start date for every program: it goes to the climbing
 * program selected when the app updates, the one it was set for.
 */
export function migrateWorkoutStore(persisted: unknown, version: number): Record<string, unknown> {
  const state = { ...((persisted ?? {}) as Record<string, unknown>) }
  if (version < 1) {
    const { programStartDate } = state
    delete state.programStartDate
    state.programStartDates =
      typeof programStartDate === 'string' ? { [climbingProgramOnDisk()]: programStartDate } : {}
  }
  return state
}

/** The day the program was started on this phone, if it was */
export function useProgramStartDate(programId: ProgramId): string | null {
  return useWorkoutStore((s) => s.programStartDates[programId] ?? null)
}
