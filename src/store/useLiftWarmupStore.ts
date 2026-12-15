import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface LiftWarmupStore {
  /**
   * Lifts (by track) whose warm-up sets are turned off: their first set
   * starts right away. Every other lift with kilos gets its warm-up.
   */
  off: string[]
  /** Turns the warm-up sets of a lift on or off, for every session to come */
  setWarmup: (track: string, on: boolean) => void
}

export const useLiftWarmupStore = create<LiftWarmupStore>()(
  persist(
    (set) => ({
      off: [],
      setWarmup: (track, on) =>
        set((state) => {
          const others = state.off.filter((t) => t !== track)
          return { off: on ? others : [...others, track] }
        }),
    }),
    { name: 'LSDita-lift-warmup' },
  ),
)
