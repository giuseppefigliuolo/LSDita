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
  /**
   * Corrects set `setNumber` (1-based) of an entry, or takes it out with
   * null (a typo found in Progressi); an entry left with no set goes
   */
  editSet: (entryId: string, setNumber: number, set: LoggedSet | null) => void
  /**
   * The lifts of a run written down by hand: every entry of the run
   * (`runId`) goes, `entries` take their place
   */
  replaceRun: (runId: string, entries: SetLogEntry[]) => void
  /** Takes a whole session of a lift out of the log, drops included */
  deleteEntry: (entryId: string) => void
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

      editSet: (entryId, setNumber, logged) =>
        set((state) => {
          const existing = state.entries.find((e) => e.id === entryId)
          if (!existing || setNumber < 1 || setNumber > existing.sets.length) return state
          const sets = existing.sets.map((s, i) => (i === setNumber - 1 ? logged : s))
          // Holes at the end mean nothing: a set taken out last shortens the entry
          while (sets.length > 0 && sets[sets.length - 1] == null) sets.pop()
          const extras = { ...existing.extras }
          if (logged == null) delete extras[setNumber]
          const hasExtras = Object.keys(extras).length > 0
          if (sets.length === 0 && !hasExtras) {
            return { entries: state.entries.filter((e) => e.id !== entryId) }
          }
          const entry: SetLogEntry = { ...existing, sets }
          if (hasExtras) entry.extras = extras
          else delete entry.extras
          return { entries: state.entries.map((e) => (e.id === entryId ? entry : e)) }
        }),

      replaceRun: (runId, entries) =>
        set((state) => ({ entries: [...state.entries.filter((e) => e.runId !== runId), ...entries] })),

      deleteEntry: (entryId) =>
        set((state) => ({ entries: state.entries.filter((e) => e.id !== entryId) })),

      clearAll: () => set({ entries: [] }),
    }),
    { name: 'LSDita-set-log' },
  ),
)
