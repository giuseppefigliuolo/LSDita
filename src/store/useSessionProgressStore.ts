import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ExerciseOverride } from '../components/timer/useWorkoutFlow'
import type { CompletedExercise } from '../types'

/**
 * Where an interrupted session left off. Always points at the start of a set:
 * a set cut short is redone from its first rep on resume.
 */
export interface SessionSnapshot {
  /** Exercise ids at save time; a snapshot for an edited day is discarded. */
  exerciseIds: string[]
  exerciseIndex: number
  currentSet: number
  overrides: Record<number, ExerciseOverride>
  skippedExercises: string[]
  completedExercises: number
  elapsedSeconds: number
  /** Sets done per exercise index, for jumpsets */
  jumpsetDone?: Record<number, number>
  /** Indexes where the "oppure" exercise was picked */
  alternatives?: number[]
  /** Seconds hung so far; missing on snapshots saved before 1.19.0 */
  hangSeconds?: number
  /** Exercises done so far; missing on snapshots saved before 1.22.0 */
  exercises?: CompletedExercise[]
  /** Kilos the hangboard load was moved from the card's, per exercise index */
  loadAdjust?: Record<number, number>
  /** Sets skipped one at a time, per exercise index */
  setsSkipped?: Record<number, number>
  /** Identity of the run, so the resumed session updates the same record. */
  startedAt: number
  dateStr: string
  updatedAt: string
}

interface SessionProgressStore {
  sessions: Record<string, SessionSnapshot>
  saveSession: (key: string, snapshot: SessionSnapshot) => void
  clearSession: (key: string) => void
  /** Every interrupted session gone ("Reset Programma") */
  clearAll: () => void
}

export const useSessionProgressStore = create<SessionProgressStore>()(
  persist(
    (set) => ({
      sessions: {},

      saveSession: (key, snapshot) =>
        set((state) => ({ sessions: { ...state.sessions, [key]: snapshot } })),

      clearSession: (key) =>
        set((state) => {
          if (!(key in state.sessions)) return state
          const sessions = { ...state.sessions }
          delete sessions[key]
          return { sessions }
        }),

      clearAll: () => set({ sessions: {} })
    }),
    {
      name: 'LSDita-session-progress'
    }
  )
)

/**
 * Returns the snapshot only if it still matches the day's exercises and, when
 * `startedAt` is given, belongs to that run.
 */
export function resumableSession(
  snapshot: SessionSnapshot | undefined,
  exerciseIds: string[],
  startedAt?: number
): SessionSnapshot | null {
  if (!snapshot) return null
  if (startedAt !== undefined && snapshot.startedAt !== startedAt) return null
  const matches =
    snapshot.exerciseIds.length === exerciseIds.length &&
    snapshot.exerciseIds.every((id, i) => id === exerciseIds[i]) &&
    snapshot.exerciseIndex < exerciseIds.length
  return matches ? snapshot : null
}
