import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SavedWarmup } from '../utils/liftWarmup'

interface LiftWarmupStore {
  /**
   * Lifts (by track) whose warm-up sets are turned off: their first set
   * starts right away. Every other lift with kilos gets its warm-up.
   */
  off: string[]
  /** Warm-ups changed with − and + (by track): the next sessions start from them */
  saved: Record<string, SavedWarmup>
  /** Turns the warm-up sets of a lift on or off, for every session to come */
  setWarmup: (track: string, on: boolean) => void
  /** Remembers a lift's warm-up as done, for every session to come */
  saveWarmup: (track: string, warmup: SavedWarmup) => void
}

export const useLiftWarmupStore = create<LiftWarmupStore>()(
  persist(
    (set) => ({
      off: [],
      saved: {},
      setWarmup: (track, on) =>
        set((state) => {
          const others = state.off.filter((t) => t !== track)
          return { off: on ? others : [...others, track] }
        }),
      saveWarmup: (track, warmup) =>
        set((state) => ({
          saved: {
            ...state.saved,
            [track]: { workKg: warmup.workKg, sets: warmup.sets.map(({ kg, reps }) => ({ kg, reps })) },
          },
        })),
    }),
    { name: 'LSDita-lift-warmup' },
  ),
)
