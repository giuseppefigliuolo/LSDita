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
  clearAll: () => void
}

export const useSetLogStore = create<SetLogStore>()(
  persist(
    (set) => ({
      entries: [],

      logSet: (meta, setNumber, logged) =>
        set((state) => {
          const id = setLogEntryId(meta.track, meta.runId)
          const existing = state.entries.find((e) => e.id === id)
          const sets = [...(existing?.sets ?? [])]
          while (sets.length < setNumber - 1) sets.push(null)
          sets[setNumber - 1] = logged
          const entry: SetLogEntry = { ...meta, id, sets }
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
