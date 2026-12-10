import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { BodyEntry } from '../types'

interface BodyStore {
  /** Body measurements, oldest first */
  entries: BodyEntry[]
  addEntry: (entry: BodyEntry) => void
  removeEntry: (id: string) => void
  clearAll: () => void
}

/** "Corpo" in Progressi: weight and circumferences; the photos themselves live in IndexedDB */
export const useBodyStore = create<BodyStore>()(
  persist(
    (set) => ({
      entries: [],
      // A measure belongs to a day: one without a valid date is not saved
      addEntry: (entry) =>
        set((s) =>
          /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
            ? { entries: [...s.entries, entry].sort((a, b) => a.date.localeCompare(b.date)) }
            : s,
        ),
      removeEntry: (id) => set((s) => ({ entries: s.entries.filter((e) => e.id !== id) })),
      clearAll: () => set({ entries: [] }),
    }),
    { name: 'LSDita-body' },
  ),
)
