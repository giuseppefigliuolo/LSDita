import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { FallSession } from '../types'

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

interface FallStore {
  /** "Scala del volo": one session per day, oldest first */
  sessions: FallSession[]
  /**
   * Saves the day's session: a day has one, so a second save that day
   * replaces it. `replacing` is the session being corrected (it may have
   * moved to another day).
   */
  saveSession: (session: Omit<FallSession, 'id'>, replacing?: string) => void
  removeSession: (id: string) => void
}

export const fallSessionId = (date: string) => `falls-${date}`

export const useFallStore = create<FallStore>()(
  persist(
    (set) => ({
      sessions: [],
      saveSession: (session, replacing) =>
        set((s) => {
          if (!ISO_DAY.test(session.date)) return s
          const id = fallSessionId(session.date)
          const others = s.sessions.filter((x) => x.id !== id && x.id !== replacing && x.date !== session.date)
          return { sessions: [...others, { ...session, id }].sort((a, b) => a.date.localeCompare(b.date)) }
        }),
      removeSession: (id) => set((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) })),
    }),
    { name: 'LSDita-falls' },
  ),
)
