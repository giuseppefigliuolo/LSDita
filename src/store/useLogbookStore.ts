import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Climb } from '../types'

interface LogbookStore {
  climbs: Climb[]
  /** Grade pyramid goals picked by hand, by "kind:mode" (see pyramidGoalKey); missing = the next grade */
  pyramidGoals: Record<string, string>
  addClimb: (climb: Climb) => void
  updateClimb: (id: string, patch: Partial<Climb>) => void
  deleteClimb: (id: string) => void
  /** null goes back to the next grade */
  setPyramidGoal: (key: string, grade: string | null) => void
}

export const useLogbookStore = create<LogbookStore>()(
  persist(
    (set) => ({
      climbs: [],
      pyramidGoals: {},
      addClimb: (climb) => set((s) => ({ climbs: [...s.climbs, climb] })),
      updateClimb: (id, patch) =>
        set((s) => ({
          climbs: s.climbs.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      deleteClimb: (id) =>
        set((s) => ({ climbs: s.climbs.filter((c) => c.id !== id) })),
      setPyramidGoal: (key, grade) =>
        set((s) => {
          const pyramidGoals = { ...s.pyramidGoals }
          if (grade == null) delete pyramidGoals[key]
          else pyramidGoals[key] = grade
          return { pyramidGoals }
        }),
    }),
    { name: 'LSDita-logbook' },
  ),
)
