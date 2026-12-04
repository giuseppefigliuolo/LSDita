import { useEffect } from 'react'
import { create } from 'zustand'

/**
 * Counts the open editors that hold back a waiting app update (see
 * `canApplyUpdate`). In memory only: after a reload nothing is open.
 */
interface UpdateHoldStore {
  holds: number
  hold: () => void
  release: () => void
}

export const useUpdateHoldStore = create<UpdateHoldStore>()((set) => ({
  holds: 0,
  hold: () => set((s) => ({ holds: s.holds + 1 })),
  release: () => set((s) => ({ holds: Math.max(0, s.holds - 1) })),
}))

/** Keeps a waiting app update from reloading the page while `active` is true. */
export function useHoldUpdates(active = true) {
  const hold = useUpdateHoldStore((s) => s.hold)
  const release = useUpdateHoldStore((s) => s.release)
  useEffect(() => {
    if (!active) return
    hold()
    return release
  }, [active, hold, release])
}
