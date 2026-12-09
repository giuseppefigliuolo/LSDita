import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { LoggedSet, SetLogEntry } from '../types'
import { setLogEntryId } from '../utils/setLog'

export type SetLogMeta = Omit<SetLogEntry, 'id' | 'sets'>

interface SetLogStore {
  /** Every tracked exercise of every run, oldest first */
  entries: SetLogEntry[]
  /** Saves set `setNumber` (1-based) of the run's entry for the lift, creating it if needed */
  logSet: (meta: SetLogMeta, setNumber: number, set: LoggedSet) => void
  /** Saves drop or mini-set `index` (1-based) done after set `setNumber` */
  logExtra: (meta: SetLogMeta, setNumber: number, index: number, set: LoggedSet) => void
  /** Kilos per −/+ tap chosen for a lift (by track), when not the program's */
  kgSteps: Record<string, number>
  setKgStep: (track: string, step: number) => void
  clearAll: () => void
}

export const useSetLogStore = create<SetLogStore>()(
  persist(
    (set) => ({
      entries: [],
      kgSteps: {},

      setKgStep: (track, step) => set((state) => ({ kgSteps: { ...state.kgSteps, [track]: step } })),

      logSet: (meta, setNumber, logged) =>
        set((state) => {
          const id = setLogEntryId(meta.track, meta.runId)
          const existing = state.entries.find((e) => e.id === id)
          const sets = [...(existing?.sets ?? [])]
          while (sets.length < setNumber - 1) sets.push(null)
          sets[setNumber - 1] = logged
          const entry: SetLogEntry = { ...meta, id, sets, ...(existing?.extras && { extras: existing.extras }) }
          return {
            entries: existing
              ? state.entries.map((e) => (e.id === id ? entry : e))
              : [...state.entries, entry],
          }
        }),

      logExtra: (meta, setNumber, index, logged) =>
        set((state) => {
          const id = setLogEntryId(meta.track, meta.runId)
          const existing = state.entries.find((e) => e.id === id)
          const extras = { ...existing?.extras }
          const list = [...(extras[setNumber] ?? [])]
          list[index - 1] = logged
          // A hole can't happen (drops come in order), but never leave one
          extras[setNumber] = Array.from(list, (s) => s ?? logged)
          const entry: SetLogEntry = { ...meta, id, sets: existing?.sets ?? [], extras }
          return {
            entries: existing
              ? state.entries.map((e) => (e.id === id ? entry : e))
              : [...state.entries, entry],
          }
        }),

      clearAll: () => set({ entries: [] }),
    }),
    { name: 'LSDita-set-log' },
  ),
)
